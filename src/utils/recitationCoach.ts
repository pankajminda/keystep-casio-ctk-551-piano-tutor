import { getSwarDetails, midiToNoteName } from './musicTheory';

export type RecitationMode = 'off' | 'count' | 'notes';

/**
 * Lightweight browser Web Speech recitation coach that calls out beats ("1, 2, 3, 4")
 * or Sargam/Note names ("Sa, Re, Ga, Ma") cleanly without blocking audio playback.
 */
export function speakRecitationCue(text: string, rate = 1.15): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const trimmed = text.trim();
  if (!trimmed) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(trimmed);
    utterance.rate = Math.max(0.85, Math.min(1.5, rate));
    utterance.volume = 0.72;
    utterance.pitch = 1.02;
    window.speechSynthesis.speak(utterance);
  } catch {
    // ignore speech synthesis restrictions in headless/restricted browsers
  }
}

export function stopRecitation(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function formatRecitationPhrase(
  mode: RecitationMode,
  isIndian: boolean,
  beat: number,
  beatsPerMeasure: number,
  primaryMidi: number | undefined,
  saPitchClass: number
): string {
  if (mode === 'off') return '';
  if (mode === 'count') {
    const beatInBar = (beat % beatsPerMeasure) + 1;
    const whole = Math.floor(beatInBar);
    const isHalf = Math.abs(beatInBar - whole - 0.5) < 0.08;
    if (isIndian) {
      const bols = ['Dha', 'Dhin', 'Dhin', 'Dha', 'Ta', 'Tin', 'Tin', 'Ta'];
      return isHalf ? 'a' : bols[(whole - 1) % bols.length] ?? String(whole);
    }
    return isHalf ? 'and' : String(whole);
  }

  if (primaryMidi === undefined) return '';
  if (isIndian) {
    const swar = getSwarDetails(primaryMidi, saPitchClass);
    const base = swar.compact.replace(/['.♯]/g, '');
    return base;
  }
  return midiToNoteName(primaryMidi).replace(/\d/g, '').replace('♯', ' sharp').replace('♭', ' flat');
}
