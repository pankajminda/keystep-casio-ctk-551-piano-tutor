import {
  MidiConnectionStatus,
  MidiInputDeviceInfo,
  MidiNoteOffEvent,
  MidiNoteOnEvent,
  MidiOutputDeviceInfo,
  MidiPitchBendEvent,
  MidiStateSnapshot,
  MidiSustainEvent,
} from '../types/music';
import { CTK551_MAX_MIDI, CTK551_MIN_MIDI } from '../utils/musicTheory';
import { BackingStyleId, pianoSynth, TAAL_DEFINITIONS } from './pianoSynth';

export interface MidiEventSubscriber {
  onNoteOn?: (event: MidiNoteOnEvent) => void;
  onNoteOff?: (event: MidiNoteOffEvent) => void;
  onSustain?: (event: MidiSustainEvent) => void;
  onPitchBend?: (event: MidiPitchBendEvent) => void;
}

type StateListener = (snapshot: MidiStateSnapshot) => void;

const SYNTH_MONITOR_STORAGE_KEY = 'keystep_midi_synth_monitor_v1';
const MIDI_OUT_STORAGE_KEY = 'keystep_midi_out_enabled_v1';
const MIDI_AUTO_TONE_STORAGE_KEY = 'keystep_midi_auto_tone_v1';

function loadBoolPref(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage quota issues
  }
  return fallback;
}

function saveBoolPref(key: string, enabled: boolean): void {
  try {
    localStorage.setItem(key, enabled ? 'true' : 'false');
  } catch {
    // ignore storage quota issues
  }
}

export function velocityToDynamicLabel(velocity: number): 'pp' | 'p' | 'mf' | 'f' | 'ff' {
  if (velocity < 32) return 'pp';
  if (velocity < 56) return 'p';
  if (velocity < 88) return 'mf';
  if (velocity < 112) return 'f';
  return 'ff';
}

function isVirtualLoopbackDevice(device: MidiInputDeviceInfo): boolean {
  const label = `${device.name} ${device.manufacturer}`.trim().toLowerCase();
  return label.startsWith('midi through') || label.includes('midi through port');
}

/**
 * Plug-and-play Web MIDI Engine tailored for connecting the Casio CTK-551 (5-pin DIN MIDI OUT)
 * via class-compliant USB-MIDI interfaces such as the Roland UM-ONE mk2.
 *
 * Features:
 * - Hot-plug detection (`onstatechange`) with automatic port binding & stuck-note cleanup on disconnect
 * - Standard MIDI Running Status & Note-On velocity=0 -> Note-Off normalization
 * - Filters out GM Percussion Channel 10 so CTK-551 rhythm drums never pollute piano key tracking
 * - Tracks polyphonic held keys, Touch Response velocity (1-127), Sustain Pedal (CC 64), and 14-bit Pitch Bend
 * - Optional Headphone Synth Monitor toggle (muted by default when using CTK-551 built-in speakers)
 */
class WebMidiEngine {
  private access: MIDIAccess | null = null;
  private connectPromise: Promise<boolean> | null = null;
  private boundInputs = new Map<string, MIDIInput>();
  private boundOutputs = new Map<string, MIDIOutput>();
  private heldByPort = new Map<string, Set<number>>();
  private activeOutTimers = new Set<number>();

  private status: MidiConnectionStatus;
  private devices: MidiInputDeviceInfo[] = [];
  private outputDevices: MidiOutputDeviceInfo[] = [];
  private selectedDeviceId: string | null = null;
  private sustainDown = false;
  private pitchBendCents = 0;
  private lastNoteOn: MidiStateSnapshot['lastNoteOn'] = null;
  private synthMonitorEnabled = loadBoolPref(SYNTH_MONITOR_STORAGE_KEY, false);
  private midiOutEnabled = loadBoolPref(MIDI_OUT_STORAGE_KEY, true);
  private autoToneEnabled = loadBoolPref(MIDI_AUTO_TONE_STORAGE_KEY, true);
  private errorMessage: string | null = null;

  private stateListeners = new Set<StateListener>();
  private eventSubscribers = new Set<MidiEventSubscriber>();
  private cachedSnapshot: MidiStateSnapshot;

  constructor() {
    const supported =
      typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
    this.status = supported ? 'idle' : 'unsupported';
    this.cachedSnapshot = this.buildSnapshot();

    // Non-intrusive auto-init if browser already allows non-sysex MIDI without blocking
    if (supported && typeof window !== 'undefined') {
      void this.trySilentAutoConnect();
    }
  }

  private async trySilentAutoConnect(): Promise<void> {
    try {
      if (navigator.permissions?.query) {
        const perm = await navigator.permissions.query({
          name: 'midi' as PermissionName,
        });
        if (perm.state === 'granted' || perm.state === 'prompt') {
          // Non-sysex Web MIDI is silently granted in Chromium desktop/Android or remembers prior approval
          if (perm.state === 'granted') {
            await this.connect();
          }
          perm.onchange = () => {
            if (perm.state === 'granted' && !this.access) {
              void this.connect();
            }
          };
        }
      }
    } catch {
      // Permissions API may not support 'midi' query in all browsers; explicit connect() handles it
    }
  }

  public isSupported(): boolean {
    return typeof navigator !== 'undefined' && typeof navigator.requestMIDIAccess === 'function';
  }

  public getSnapshot(): MidiStateSnapshot {
    return this.cachedSnapshot;
  }

  public subscribeState(listener: StateListener): () => void {
    this.stateListeners.add(listener);
    listener(this.cachedSnapshot);
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public subscribeEvents(subscriber: MidiEventSubscriber): () => void {
    this.eventSubscribers.add(subscriber);
    return () => {
      this.eventSubscribers.delete(subscriber);
    };
  }

  public setSelectedDeviceId(deviceId: string | null): void {
    this.selectedDeviceId = deviceId;
    this.clearAllHeldNotes();
    this.emitState();
  }

  public setSynthMonitorEnabled(enabled: boolean): void {
    this.synthMonitorEnabled = enabled;
    saveBoolPref(SYNTH_MONITOR_STORAGE_KEY, enabled);
    this.emitState();
  }

  public setMidiOutEnabled(enabled: boolean): void {
    this.midiOutEnabled = enabled;
    saveBoolPref(MIDI_OUT_STORAGE_KEY, enabled);
    if (!enabled) {
      this.allNotesOff();
    }
    this.emitState();
  }

  public setAutoToneEnabled(enabled: boolean): void {
    this.autoToneEnabled = enabled;
    saveBoolPref(MIDI_AUTO_TONE_STORAGE_KEY, enabled);
    this.emitState();
  }

  public clearAllHeldNotes(): void {
    this.heldByPort.forEach((set) => set.clear());
    this.sustainDown = false;
    this.pitchBendCents = 0;
    this.emitState();
  }

  private getPrimaryOutput(): MIDIOutput | null {
    if (!this.midiOutEnabled || this.outputDevices.length === 0) return null;
    const hw = this.outputDevices.find((d) => !isVirtualLoopbackDevice(d));
    const chosen = hw ?? this.outputDevices[0];
    return chosen ? (this.boundOutputs.get(chosen.id) ?? null) : null;
  }

  /** Returns true when a real hardware MIDI OUT port is connected and enabled. */
  public canSendMidiOut(): boolean {
    return Boolean(this.getPrimaryOutput());
  }

  /** Sends a General MIDI Program Change (0..127) to auto-select tones on the Casio CTK-551. */
  public sendProgramChange(program: number, channel = 0): boolean {
    if (!this.autoToneEnabled) return false;
    const out = this.getPrimaryOutput();
    if (!out) return false;
    const ch = Math.max(0, Math.min(15, Math.round(channel)));
    const prog = Math.max(0, Math.min(127, Math.round(program)));
    try {
      out.send([0xc0 | ch, prog]);
      return true;
    } catch {
      return false;
    }
  }

  public sendNoteOn(midi: number, velocity = 92, channel = 0): boolean {
    const out = this.getPrimaryOutput();
    if (!out) return false;
    const ch = Math.max(0, Math.min(15, Math.round(channel)));
    const note = Math.max(0, Math.min(127, Math.round(midi)));
    const vel = Math.max(1, Math.min(127, Math.round(velocity)));
    try {
      out.send([0x90 | ch, note, vel]);
      return true;
    } catch {
      return false;
    }
  }

  public sendNoteOff(midi: number, channel = 0): void {
    const out = this.getPrimaryOutput();
    if (!out) return;
    const ch = Math.max(0, Math.min(15, Math.round(channel)));
    const note = Math.max(0, Math.min(127, Math.round(midi)));
    try {
      out.send([0x80 | ch, note, 0]);
    } catch {
      // ignore disconnected output
    }
  }

  /** Plays a timed note directly out through the Casio CTK-551's built-in speakers via MIDI OUT. */
  public playNoteOut(midi: number, durationSec = 0.5, velocityNorm = 0.78, channel = 0): boolean {
    const vel = Math.max(24, Math.min(120, Math.round(velocityNorm * 127)));
    if (!this.sendNoteOn(midi, vel, channel)) return false;
    const durMs = Math.max(80, Math.round(durationSec * 1000));
    const timer = window.setTimeout(() => {
      this.activeOutTimers.delete(timer);
      this.sendNoteOff(midi, channel);
    }, durMs);
    this.activeOutTimers.add(timer);
    return true;
  }

  public playChordOut(midis: number[], durationSec = 0.55, velocityNorm = 0.78, channel = 0): boolean {
    let sentAny = false;
    for (const m of midis) {
      if (this.playNoteOut(m, durationSec, velocityNorm, channel)) {
        sentAny = true;
      }
    }
    return sentAny;
  }

  /** Sends General MIDI Channel 10 drum groove + optional soft Channel 2 backing pad to the Casio speakers. */
  public sendBackingBeatOut(
    style: BackingStyleId,
    beatIndex: number,
    beatsPerMeasure: number,
    beatDurationMs: number,
    chordMidis?: number[]
  ): boolean {
    const out = this.getPrimaryOutput();
    if (!out || style === 'off') return false;

    const beatInBar = ((beatIndex % beatsPerMeasure) + beatsPerMeasure) % beatsPerMeasure;
    const isDownbeat = beatInBar === 0;
    const halfMs = Math.max(90, Math.round(beatDurationMs * 0.5));
    const hitDrum = (drumNote: number, vel: number, delayMs = 0) => {
      const trigger = () => {
        try {
          out.send([0x99, drumNote, vel]); // Channel 10 (index 9) GM Percussion
          const offT = window.setTimeout(() => {
            this.activeOutTimers.delete(offT);
            try {
              out.send([0x89, drumNote, 0]);
            } catch {
              // ignore
            }
          }, 90);
          this.activeOutTimers.add(offT);
        } catch {
          // ignore
        }
      };
      if (delayMs <= 0) {
        trigger();
      } else {
        const t = window.setTimeout(() => {
          this.activeOutTimers.delete(t);
          trigger();
        }, delayMs);
        this.activeOutTimers.add(t);
      }
    };

    if (style === 'metronome') {
      hitDrum(isDownbeat ? 76 : 77, isDownbeat ? 96 : 72); // Hi / Lo Woodblock
      return true;
    }

    if (style === 'pop') {
      hitDrum(42, 62); // Closed Hi-Hat
      hitDrum(42, 46, halfMs);
      if (isDownbeat || (beatsPerMeasure === 4 && beatInBar === 2)) {
        hitDrum(36, 94); // Bass Drum
      }
      if (beatInBar === 1 || beatInBar === 3) {
        hitDrum(38, 86); // Acoustic Snare
      }
    } else if (style === 'waltz') {
      if (isDownbeat) {
        hitDrum(36, 88);
      } else {
        hitDrum(37, 68); // Side Stick
        hitDrum(42, 54);
      }
    } else if (style === 'march') {
      if (isDownbeat || beatInBar === 2) {
        hitDrum(36, 94);
      } else {
        hitDrum(38, 84);
      }
      hitDrum(38, 52, halfMs);
    } else if (style === 'bossa') {
      hitDrum(51, 58); // Ride Cymbal
      hitDrum(51, 44, halfMs);
      if (isDownbeat || beatInBar === 2) hitDrum(36, 78);
      if (isDownbeat || beatInBar === 3) hitDrum(37, 74); // Rimshot clave feel
      if (beatInBar === 1) hitDrum(37, 66, halfMs);
    } else if (
      style === 'teentaal' ||
      style === 'keherwa' ||
      style === 'dadra' ||
      style === 'rupak' ||
      style === 'jhaptal'
    ) {
      const def = TAAL_DEFINITIONS[style];
      const matraIdx = ((beatIndex % def.matras) + def.matras) % def.matras;
      const beatDef = def.beats[matraIdx];
      const isSam = beatDef.marker === '×';
      if (beatDef.hit === 'dha') {
        hitDrum(64, isSam ? 102 : 88); // Low Conga (Bayan)
        hitDrum(60, isSam ? 88 : 74); // Hi Bongo (Dayan)
      } else if (beatDef.hit === 'ge') {
        hitDrum(64, 82); // Open Bayan
      } else if (beatDef.hit === 'tin') {
        hitDrum(62, isSam ? 92 : 76); // Mute Hi Conga (Tin/Khali)
      } else {
        hitDrum(60, 74); // Crisp Na
      }
    } else if (style === 'bollywood') {
      // GM Congas / Bongos emulate Tabla Bayan & Dayan cleanly on Casio CTK-551!
      if (isDownbeat) {
        hitDrum(64, 96); // Low Conga (Dha / Ghe)
        hitDrum(60, 82); // Hi Bongo (Na)
        hitDrum(61, 56, halfMs); // Low Bongo (Ti)
      } else if (beatInBar === 1) {
        hitDrum(61, 78); // Dhin / Tin
        hitDrum(60, 62, halfMs);
      } else if (beatInBar === 2) {
        hitDrum(62, 76); // Mute Hi Conga (Na / Tin)
        hitDrum(60, 64, halfMs);
      } else {
        hitDrum(64, 84);
        hitDrum(62, 74);
        hitDrum(61, 58, halfMs);
      }
    }

    // Soft accompaniment chord/bass pad on Channel 2 on downbeats
    if (isDownbeat && chordMidis && chordMidis.length > 0) {
      const padDurSec = Math.min(2.2, (beatDurationMs * beatsPerMeasure) / 1000 * 0.85);
      this.playChordOut(chordMidis.slice(0, 3), padDurSec, 0.36, 1);
    }

    return true;
  }

  /** Immediately silences any scheduled or active MIDI OUT notes (All Notes Off CC 123). */
  public allNotesOff(): void {
    this.activeOutTimers.forEach((t) => window.clearTimeout(t));
    this.activeOutTimers.clear();
    this.boundOutputs.forEach((out) => {
      try {
        for (let ch = 0; ch < 3; ch++) {
          out.send([0xb0 | ch, 123, 0]);
        }
        out.send([0xb9, 123, 0]); // Channel 10 drums
      } catch {
        // ignore disconnected output
      }
    });
  }

  public async connect(): Promise<boolean> {
    if (!this.isSupported()) {
      this.status = 'unsupported';
      this.errorMessage =
        'Web MIDI is not supported in this browser. Use Chrome or Edge on Android, Windows, Mac, or Chromebook.';
      this.emitState();
      return false;
    }

    if (this.access) {
      this.refreshPorts();
      return this.devices.length > 0;
    }

    if (this.connectPromise) {
      return this.connectPromise;
    }

    this.status = 'connecting';
    this.errorMessage = null;
    this.emitState();

    this.connectPromise = navigator
      .requestMIDIAccess({ sysex: false })
      .then((midiAccess) => {
        this.access = midiAccess;
        this.access.onstatechange = () => {
          this.refreshPorts();
        };
        this.refreshPorts();
        this.connectPromise = null;
        return this.devices.length > 0;
      })
      .catch((err) => {
        this.connectPromise = null;
        this.status = 'denied';
        this.errorMessage =
          err instanceof Error && err.message
            ? `MIDI permission blocked: ${err.message}`
            : 'MIDI access was denied by the browser. Allow MIDI permissions in site settings.';
        this.emitState();
        return false;
      });

    return this.connectPromise;
  }

  private refreshPorts(): void {
    if (!this.access) return;

    const nextDevices: MidiInputDeviceInfo[] = [];
    const activeIds = new Set<string>();

    this.access.inputs.forEach((input) => {
      if (input.state === 'connected') {
        // Ignore virtual OS "Midi Through" loopback ports on Linux when real hardware is present, or list cleanly
        activeIds.add(input.id);
        nextDevices.push({
          id: input.id,
          name: input.name || 'USB MIDI Interface',
          manufacturer: input.manufacturer || '',
        });

        if (!this.boundInputs.has(input.id)) {
          input.onmidimessage = (evt) => this.handleMidiMessage(input, evt);
          this.boundInputs.set(input.id, input);
          this.heldByPort.set(input.id, new Set());
        }
      }
    });

    // Clean up any unplugged ports so no held note remains stuck
    Array.from(this.boundInputs.keys()).forEach((portId) => {
      if (!activeIds.has(portId)) {
        const oldInput = this.boundInputs.get(portId);
        if (oldInput) {
          oldInput.onmidimessage = null;
        }
        this.boundInputs.delete(portId);
        this.heldByPort.delete(portId);
      }
    });

    // Sort Roland UM-ONE / Casio / external USB MIDI devices ahead of generic OS virtual through ports
    nextDevices.sort((a, b) => {
      const score = (d: MidiInputDeviceInfo) => {
        const n = `${d.name} ${d.manufacturer}`.toLowerCase();
        if (n.includes('um-one') || n.includes('roland') || n.includes('casio')) return 0;
        if (n.includes('through')) return 2;
        return 1;
      };
      return score(a) - score(b);
    });

    this.devices = nextDevices;

    // If previously selected device was unplugged, reset to auto
    if (this.selectedDeviceId && !activeIds.has(this.selectedDeviceId)) {
      this.selectedDeviceId = null;
    }

    const hardwareDevices = nextDevices.filter((d) => !isVirtualLoopbackDevice(d));
    // If real hardware exists (e.g. Roland UM-ONE), ignore OS virtual Midi Through ports unless explicitly selected
    this.devices = hardwareDevices.length > 0 ? hardwareDevices : nextDevices;

    // Enumerate MIDI Outputs (e.g. Roland UM-ONE MIDI OUT -> Casio CTK-551 MIDI IN)
    const nextOutputs: MidiOutputDeviceInfo[] = [];
    const activeOutIds = new Set<string>();
    this.access.outputs.forEach((output) => {
      if (output.state === 'connected') {
        activeOutIds.add(output.id);
        nextOutputs.push({
          id: output.id,
          name: output.name || 'USB MIDI Output',
          manufacturer: output.manufacturer || '',
        });
        this.boundOutputs.set(output.id, output);
      }
    });
    Array.from(this.boundOutputs.keys()).forEach((outId) => {
      if (!activeOutIds.has(outId)) {
        this.boundOutputs.delete(outId);
      }
    });
    nextOutputs.sort((a, b) => {
      const score = (d: MidiOutputDeviceInfo) => {
        const n = `${d.name} ${d.manufacturer}`.toLowerCase();
        if (n.includes('um-one') || n.includes('roland') || n.includes('casio')) return 0;
        if (n.includes('through')) return 2;
        return 1;
      };
      return score(a) - score(b);
    });
    const hwOutputs = nextOutputs.filter((d) => !isVirtualLoopbackDevice(d));
    this.outputDevices = hwOutputs.length > 0 ? hwOutputs : nextOutputs;

    this.status =
      hardwareDevices.length > 0 || (this.selectedDeviceId !== null && nextDevices.length > 0)
        ? 'connected'
        : 'no-device';
    this.errorMessage = null;
    this.emitState();
  }

  private getCombinedHeldMidis(): number[] {
    const union = new Set<number>();
    this.heldByPort.forEach((portSet, portId) => {
      if (this.selectedDeviceId && portId !== this.selectedDeviceId) return;
      portSet.forEach((m) => union.add(m));
    });
    return Array.from(union).sort((a, b) => a - b);
  }

  private handleMidiMessage(input: MIDIInput, event: MIDIMessageEvent): void {
    if (this.selectedDeviceId && input.id !== this.selectedDeviceId) {
      return;
    }

    const data = event.data;
    if (!data || data.length === 0) return;

    const statusByte = data[0];

    // Ignore MIDI System Real-Time & System Common messages (0xF0..0xFF: Clock 0xF8, Active Sensing 0xFE, SysEx)
    if (statusByte >= 0xf0) {
      return;
    }

    const command = statusByte & 0xf0;
    const channelZeroIdx = statusByte & 0x0f;
    const channel = channelZeroIdx + 1; // 1..16

    // Ignore General MIDI Drum Channel 10 so CTK-551 Auto-Rhythm percussion doesn't light piano keys
    if (channel === 10) {
      return;
    }

    const portSet = this.heldByPort.get(input.id) ?? new Set<number>();
    if (!this.heldByPort.has(input.id)) {
      this.heldByPort.set(input.id, portSet);
    }

    const now = event.timeStamp || performance.now();

    // Note On (0x90) with velocity > 0
    if (command === 0x90 && data.length >= 3) {
      const midi = data[1];
      const velocity = data[2];

      if (velocity === 0) {
        // Standard MIDI Running Status convention: Note On with velocity 0 === Note Off
        this.processNoteOff(portSet, midi, channel, now);
        return;
      }

      if (midi < CTK551_MIN_MIDI || midi > CTK551_MAX_MIDI) {
        // Still allow notes slightly outside 61-key range if transposed, or clamp tracking cleanly
        if (midi < 21 || midi > 108) return;
      }

      portSet.add(midi);
      const heldMidis = this.getCombinedHeldMidis();
      const dynamicLabel = velocityToDynamicLabel(velocity);
      const velocityNorm = Math.min(1, Math.max(0.05, velocity / 127));

      this.lastNoteOn = {
        midi,
        velocity,
        dynamicLabel,
        channel,
      };

      if (this.synthMonitorEnabled) {
        pianoSynth.startNote(midi, Math.max(0.2, velocityNorm * 0.92));
      }

      this.emitState();

      const payload: MidiNoteOnEvent = {
        midi,
        velocity,
        velocityNorm,
        dynamicLabel,
        channel,
        deviceName: input.name || 'MIDI Keyboard',
        timestamp: now,
        heldMidis,
      };
      this.eventSubscribers.forEach((sub) => sub.onNoteOn?.(payload));
      return;
    }

    // Note Off (0x80)
    if (command === 0x80 && data.length >= 2) {
      const midi = data[1];
      this.processNoteOff(portSet, midi, channel, now);
      return;
    }

    // Control Change (0xB0): Sustain Pedal (CC 64) & All Notes Off (CC 120 / CC 123)
    if (command === 0xb0 && data.length >= 3) {
      const cc = data[1];
      const value = data[2];

      if (cc === 64) {
        const down = value >= 64;
        this.sustainDown = down;
        if (this.synthMonitorEnabled) {
          pianoSynth.setSustainPedal(down);
        }
        this.emitState();
        const payload: MidiSustainEvent = { down, value, channel };
        this.eventSubscribers.forEach((sub) => sub.onSustain?.(payload));
      } else if (cc === 120 || cc === 123) {
        portSet.clear();
        pianoSynth.stopAllNotes();
        this.emitState();
      }
      return;
    }

    // Pitch Bend Wheel (0xE0): 14-bit LSB + MSB (center = 8192, CTK-551 range = ±200 cents)
    if (command === 0xe0 && data.length >= 3) {
      const lsb = data[1] & 0x7f;
      const msb = data[2] & 0x7f;
      const raw14Bit = (msb << 7) | lsb;
      const normalized = Math.max(-1, Math.min(1, (raw14Bit - 8192) / 8192));
      const cents = Math.round(normalized * 200);
      this.pitchBendCents = cents;
      this.emitState();

      const payload: MidiPitchBendEvent = {
        raw14Bit,
        normalized,
        cents,
        channel,
      };
      this.eventSubscribers.forEach((sub) => sub.onPitchBend?.(payload));
    }
  }

  private processNoteOff(
    portSet: Set<number>,
    midi: number,
    channel: number,
    timestamp: number
  ): void {
    portSet.delete(midi);
    const heldMidis = this.getCombinedHeldMidis();
    if (!heldMidis.includes(midi)) {
      pianoSynth.stopNote(midi);
    }
    this.emitState();

    const payload: MidiNoteOffEvent = {
      midi,
      channel,
      timestamp,
      heldMidis,
    };
    this.eventSubscribers.forEach((sub) => sub.onNoteOff?.(payload));
  }

  private buildSnapshot(): MidiStateSnapshot {
    const hasHardwareDevice = this.devices.some((d) => !isVirtualLoopbackDevice(d));
    const activeDevice = this.selectedDeviceId
      ? this.devices.find((d) => d.id === this.selectedDeviceId) ?? this.devices[0]
      : this.devices.find((d) => !isVirtualLoopbackDevice(d)) ?? null;
    const hasOutputDevice = this.outputDevices.some((d) => !isVirtualLoopbackDevice(d));
    const activeOutput =
      this.outputDevices.find((d) => !isVirtualLoopbackDevice(d)) ?? this.outputDevices[0] ?? null;

    return {
      supported: this.isSupported(),
      status: this.status,
      hasHardwareDevice,
      devices: [...this.devices],
      selectedDeviceId: this.selectedDeviceId,
      primaryDeviceName: activeDevice ? activeDevice.name : null,
      hasOutputDevice,
      outputDevices: [...this.outputDevices],
      primaryOutputName: activeOutput ? activeOutput.name : null,
      midiOutEnabled: this.midiOutEnabled,
      autoToneEnabled: this.autoToneEnabled,
      heldMidis: this.getCombinedHeldMidis(),
      sustainDown: this.sustainDown,
      pitchBendCents: this.pitchBendCents,
      lastNoteOn: this.lastNoteOn ? { ...this.lastNoteOn } : null,
      synthMonitorEnabled: this.synthMonitorEnabled,
      errorMessage: this.errorMessage,
    };
  }

  private emitState(): void {
    this.cachedSnapshot = this.buildSnapshot();
    this.stateListeners.forEach((listener) => listener(this.cachedSnapshot));
  }
}

export const midiEngine = new WebMidiEngine();
