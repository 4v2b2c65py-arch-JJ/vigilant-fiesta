import type { Settings } from './types';

let voices: SpeechSynthesisVoice[] = [];

export function getVoices(): SpeechSynthesisVoice[] {
  if (typeof speechSynthesis === 'undefined') return [];
  voices = speechSynthesis.getVoices();
  if (voices.length === 0) {
    speechSynthesis.onvoiceschanged = () => {
      voices = speechSynthesis.getVoices();
    };
  }
  return voices;
}

export function speak(text: string, settings: Settings): boolean {
  if (typeof speechSynthesis === 'undefined' || !text.trim()) return false;
  stop();
  const utterance = new SpeechSynthesisUtterance(text);
  const voice = settings.voiceURI ? getVoices().find((entry) => entry.voiceURI === settings.voiceURI) : undefined;
  if (voice) utterance.voice = voice;
  utterance.rate = settings.rate;
  utterance.pitch = settings.pitch;
  utterance.volume = settings.volume;
  speechSynthesis.speak(utterance);
  return true;
}

export function stop(): void {
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
}
