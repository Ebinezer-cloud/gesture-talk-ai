export const supported = 'speechSynthesis' in window;
export const voices = () => supported ? speechSynthesis.getVoices() : [];
export function speak(text, { voice, rate } = {}) {
  if (!supported || !text.trim()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const v = voices().find(x => x.name === voice);
  if (v) { u.voice = v; u.lang = v.lang; }
  u.rate = rate || 1;
  speechSynthesis.speak(u);
}
