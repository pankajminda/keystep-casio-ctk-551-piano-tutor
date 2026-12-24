import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Square, Volume2 } from 'lucide-react';
import { pianoSynth } from '../../audio/pianoSynth';
import { TRINITY_IMPROV_GROOVES, TrinityImprovGroove } from '../../data/trinitySyllabus';
import { useMidi } from '../../hooks/useMidi';
import { NoteSpec, TrinityGradeId } from '../../types/music';
import { CasioKeyboard, KeyboardHitBurst } from '../CasioKeyboard';

interface TrinityImprovisationStudioProps {
  grade: TrinityGradeId;
}

export const TrinityImprovisationStudio: React.FC<TrinityImprovisationStudioProps> = ({
  grade,
}) => {
  const grooves = TRINITY_IMPROV_GROOVES[grade];
  const [selectedGrooveId, setSelectedGrooveId] = useState(grooves[0]?.id ?? '');
  const activeGroove: TrinityImprovGroove =
    grooves.find((g) => g.id === selectedGrooveId) ?? grooves[0];

  const [isPlaying, setIsPlaying] = useState(false);
  const [tempoBpm, setTempoBpm] = useState(activeGroove.tempoBpm);
  const [currentBarIdx, setCurrentBarIdx] = useState(0);
  const [currentBeatInBar, setCurrentBeatInBar] = useState(0);
  const [pressedMidis, setPressedMidis] = useState<number[]>([]);
  const [hitBursts, setHitBursts] = useState<KeyboardHitBurst[]>([]);
  const [notesPlayedCount, setNotesPlayedCount] = useState(0);

  const burstIdRef = useRef(0);
  const stepCounterRef = useRef(0);

  useEffect(() => {
    setSelectedGrooveId(grooves[0]?.id ?? '');
    setTempoBpm(grooves[0]?.tempoBpm ?? 96);
    setIsPlaying(false);
    setCurrentBarIdx(0);
    setCurrentBeatInBar(0);
  }, [grade, grooves]);

  useEffect(() => {
    setTempoBpm(activeGroove.tempoBpm);
    setIsPlaying(false);
    setCurrentBarIdx(0);
    setCurrentBeatInBar(0);
  }, [activeGroove]);

  // Looping rhythm + chord backing track
  useEffect(() => {
    if (!isPlaying) return;
    const beatMs = (60 / tempoBpm) * 1000;
    const beatsPerBar = activeGroove.beatsPerBar;
    const totalBars = activeGroove.bars.length;
    stepCounterRef.current = 0;

    const triggerBeat = () => {
      const totalBeat = stepCounterRef.current;
      const barIdx = Math.floor(totalBeat / beatsPerBar) % totalBars;
      const beatInBar = totalBeat % beatsPerBar;
      const bar = activeGroove.bars[barIdx];

      setCurrentBarIdx(barIdx);
      setCurrentBeatInBar(beatInBar);

      if (beatInBar === 0) {
        pianoSynth.playRhythmTick('kick');
        pianoSynth.playChord(bar.chordMidis, (beatMs * beatsPerBar) / 1050, 0.58);
      } else if (beatsPerBar === 4 && beatInBar === 2) {
        pianoSynth.playRhythmTick('snare');
      } else if (beatsPerBar === 3 && beatInBar === 1) {
        pianoSynth.playRhythmTick('hihat');
      } else if (beatInBar === beatsPerBar - 1 && barIdx === totalBars - 1) {
        pianoSynth.playRhythmTick('fill');
      } else {
        pianoSynth.playRhythmTick('hihat');
      }

      stepCounterRef.current += 1;
    };

    triggerBeat();
    const intervalId = window.setInterval(triggerBeat, beatMs);
    return () => {
      window.clearInterval(intervalId);
      pianoSynth.stopAllNotes();
    };
  }, [activeGroove, isPlaying, tempoBpm]);

  const currentBar = activeGroove.bars[currentBarIdx] ?? activeGroove.bars[0];

  const handlePlayImprovKey = (midi: number, playAudio: boolean) => {
    if (playAudio) pianoSynth.startNote(midi, 0.92);
    const isSafe = activeGroove.safePitchClasses.includes(midi % 12);
    setNotesPlayedCount((c) => c + 1);
    if (isSafe) {
      const id = ++burstIdRef.current;
      setHitBursts((prev) => [...prev.slice(-2), { id, midis: [midi], label: '♪' }]);
      window.setTimeout(() => {
        setHitBursts((prev) => prev.filter((b) => b.id !== id));
      }, 550);
    }
  };

  // Allow hardware MIDI keyboard jamming too!
  const midiSub = useMemo(
    () => ({
      onNoteOn: (ev: { midi: number }) => handlePlayImprovKey(ev.midi, false),
      onNoteOff: () => {},
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeGroove]
  );
  useMidi(midiSub);

  // Highlight all "safe" scale notes across C4..E5 (MIDI 60..76) on the keyboard
  const safeNotesSpec: NoteSpec[] = useMemo(() => {
    const specs: NoteSpec[] = [];
    for (let midi = 60; midi <= 76; midi++) {
      if (activeGroove.safePitchClasses.includes(midi % 12)) {
        specs.push({ midi, hand: 'right', finger: 1 });
      }
    }
    return specs;
  }, [activeGroove]);

  // Highlight active chord tones (pitch-class match in right hand) in emerald!
  const activeChordTonesInRH = useMemo(() => {
    const chordPcs = new Set(currentBar.chordMidis.map((m) => m % 12));
    const midis: number[] = [];
    for (let midi = 60; midi <= 76; midi++) {
      if (chordPcs.has(midi % 12)) midis.push(midi);
    }
    return isPlaying ? midis : [];
  }, [currentBar, isPlaying]);

  return (
    <div className="space-y-4">
      {/* Groove Selector + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {grooves.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => setSelectedGrooveId(g.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                activeGroove.id === g.id
                  ? 'bg-sky-600 text-white'
                  : 'border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-sky-400'
              }`}
            >
              {g.title}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
            <span className="whitespace-nowrap">Tempo:</span>
            <input
              type="range"
              min={68}
              max={136}
              value={tempoBpm}
              onChange={(e) => setTempoBpm(Number(e.target.value))}
              className="w-24 accent-sky-600 cursor-pointer"
            />
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-white w-14">
              {tempoBpm} BPM
            </span>
          </label>

          <button
            type="button"
            onClick={() => setIsPlaying((p) => !p)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
              isPlaying
                ? 'bg-rose-600 hover:bg-rose-500 text-white'
                : 'bg-sky-600 hover:bg-sky-500 text-white'
            }`}
          >
            {isPlaying ? (
              <>
                <Square className="h-3.5 w-3.5" aria-hidden="true" />
                Stop Backing Groove
              </>
            ) : (
              <>
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                Start Backing Groove
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Studio Card */}
      <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        {/* 4-Bar Chord Chart */}
        <div className="p-5 border-b border-slate-200 dark:border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {activeGroove.style} · Casio {activeGroove.ctkStyleRef} · Safe Scale:{' '}
              <strong className="text-slate-900 dark:text-white">{activeGroove.scaleName}</strong>
            </span>
            <span className="font-mono tabular-nums">
              {notesPlayedCount} creative notes played
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {activeGroove.bars.map((bar, idx) => {
              const isCurrent = isPlaying && currentBarIdx === idx;
              return (
                <div
                  key={`${bar.symbol}-${idx}`}
                  className={`rounded-xl border p-3.5 transition-colors ${
                    isCurrent
                      ? 'border-sky-500 bg-sky-500/10'
                      : 'border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/50'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono tabular-nums">Bar {idx + 1}</span>
                    {isCurrent && (
                      <span className="font-mono tabular-nums font-semibold text-sky-600 dark:text-sky-400">
                        Beat {currentBeatInBar + 1}/{activeGroove.beatsPerBar}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
                    {bar.symbol}
                  </div>
                  <p className="mt-1 text-xs text-slate-600 dark:text-slate-400 leading-snug">
                    {bar.prompt}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Volume2 className="h-3.5 w-3.5 text-sky-500" aria-hidden="true" />
              Blue keys = safe scale notes · Emerald keys = active chord tones (great landing notes!)
            </span>
          </div>
        </div>

        {/* Interactive Improvisation Keyboard (C4..E5 = units 14..24) */}
        <CasioKeyboard
          viewRange={[14, 24]}
          targetNotes={safeNotesSpec}
          matchedMidis={activeChordTonesInRH}
          detectedMidi={null}
          isWrongPitch={false}
          pressedMidis={pressedMidis}
          showNoteNames
          hitBursts={hitBursts}
          onKeyPress={(midi) => {
            setPressedMidis((prev) => (prev.includes(midi) ? prev : [...prev, midi]));
            handlePlayImprovKey(midi, true);
          }}
          onKeyRelease={(midi) => {
            pianoSynth.stopNote(midi);
            setPressedMidis((prev) => prev.filter((m) => m !== midi));
          }}
        />
      </div>
    </div>
  );
};
