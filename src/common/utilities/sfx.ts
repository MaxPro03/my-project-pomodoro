// Tiny chiptune sound effects on square waves, no audio files needed
type Note = [freq: number, start: number, length: number]

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext // older Safari
  }
}

let ctx: AudioContext | null = null

function note(audio: AudioContext, [freq, start, length]: Note, volume = 0.08) {
  const osc = audio.createOscillator()
  const gain = audio.createGain()
  osc.type = 'square'
  osc.frequency.value = freq
  gain.gain.setValueAtTime(volume, audio.currentTime + start)
  gain.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + length)
  osc.connect(gain).connect(audio.destination)
  osc.start(audio.currentTime + start)
  osc.stop(audio.currentTime + start + length)
}

function play(notes: Note[]) {
  try {
    const Context = window.AudioContext || window.webkitAudioContext
    if (!Context) return
    const audio = (ctx ??= new Context())
    if (audio.state === 'suspended') audio.resume()
    notes.forEach((n) => note(audio, n))
  } catch (e) {}
}

export const sfx = {
  blip: () => play([[880, 0, 0.06]]),
  pause: () => play([[440, 0, 0.06], [330, 0.07, 0.08]]),
  // coin-style arpeggio when an orange lands in the crate
  harvest: () => play([[523, 0, 0.08], [659, 0.08, 0.08], [784, 0.16, 0.08], [1047, 0.24, 0.2]]),
  crate: () => play([[523, 0, 0.1], [784, 0.1, 0.1], [1047, 0.2, 0.1], [1319, 0.3, 0.1], [1568, 0.4, 0.3]]),
  breakOver: () => play([[784, 0, 0.1], [587, 0.12, 0.1], [784, 0.24, 0.2]]),
}

export type SoundName = keyof typeof sfx
