import { useCallback, useEffect, useState } from 'react';
import { midiEngine, MidiEventSubscriber } from '../audio/midiEngine';
import { MidiStateSnapshot } from '../types/music';

/**
 * Reactive hook for Web MIDI connection state, connected device list (e.g. Roland UM-ONE),
 * currently held keys, sustain pedal, pitch bend, and headphone synth toggle.
 */
export function useMidi(eventSubscriber?: MidiEventSubscriber) {
  const [midiState, setMidiState] = useState<MidiStateSnapshot>(() => midiEngine.getSnapshot());

  useEffect(() => {
    return midiEngine.subscribeState(setMidiState);
  }, []);

  useEffect(() => {
    if (!eventSubscriber) return;
    return midiEngine.subscribeEvents(eventSubscriber);
  }, [eventSubscriber]);

  const connectMidi = useCallback(() => midiEngine.connect(), []);
  const setSelectedDevice = useCallback(
    (deviceId: string | null) => midiEngine.setSelectedDeviceId(deviceId),
    []
  );
  const setSynthMonitor = useCallback(
    (enabled: boolean) => midiEngine.setSynthMonitorEnabled(enabled),
    []
  );
  const setMidiOut = useCallback(
    (enabled: boolean) => midiEngine.setMidiOutEnabled(enabled),
    []
  );
  const setAutoTone = useCallback(
    (enabled: boolean) => midiEngine.setAutoToneEnabled(enabled),
    []
  );
  const resetHeldNotes = useCallback(() => midiEngine.clearAllHeldNotes(), []);

  return {
    midiState,
    connectMidi,
    setSelectedDevice,
    setSynthMonitor,
    setMidiOut,
    setAutoTone,
    resetHeldNotes,
  };
}
