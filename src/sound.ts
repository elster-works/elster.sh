// The drone drifts independently of the repeating shortwave and bell phrases.
function createSoundscape() {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)

  function modulate(target: AudioParam, rate: number, amount: number) {
    const oscillator = context.createOscillator()
    const depth = context.createGain()
    oscillator.frequency.value = rate
    depth.gain.value = amount
    oscillator.connect(depth).connect(target)
    oscillator.start()
  }

  // Open fifth underneath a slowly emerging minor second.
  const voices = [
    [73.42, 0.051, 0.035, 0],
    [110, 0.026, 0.061, -0.3],
    [146.55, 0.019, 0.08, 0.25],
    [155.56, 0.008, 0.043, -0.45],
    [220.38, 0.009, 0.029, 0.45],
  ]
  for (const [frequency, volume, rate, pan] of voices) {
    const tone = context.createOscillator()
    tone.frequency.value = frequency
    const level = context.createGain()
    level.gain.value = volume
    const position = context.createStereoPanner()
    position.pan.value = pan
    modulate(tone.detune, rate * 4, 6)
    modulate(level.gain, rate, volume * 0.78)
    tone.connect(level).connect(position).connect(master)
    tone.start()
  }

  // Filtered receiver noise rises and falls between the notes.
  const noise = context.createBuffer(
    1,
    context.sampleRate * 4,
    context.sampleRate,
  )
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  const hiss = context.createBufferSource()
  hiss.buffer = noise
  hiss.loop = true
  const band = context.createBiquadFilter()
  band.type = "bandpass"
  band.frequency.value = 1150
  band.Q.value = 1.6
  const level = context.createGain()
  level.gain.value = 0.014
  modulate(band.frequency, 0.057, 610)
  modulate(level.gain, 0.11, 0.009)
  hiss.connect(band).connect(level).connect(master)
  hiss.start()

  // Render the struck tones once. Slightly sharp upper partials decay first.
  const rate = 16000
  const phrase = context.createBuffer(1, rate * 41, rate)
  const data = phrase.getChannelData(0)
  function strike(start: number, hz: number, volume: number, decay: number) {
    for (let i = 0; i < 9 * decay * rate; i++) {
      const t = i / rate
      const phase = 2 * Math.PI * hz * t + 0.16 * Math.sin(4 * t)
      const tail = Math.exp(-t / decay)
      const note =
        Math.sin(phase) +
        0.29 * tail * Math.sin(phase * 2.013) +
        0.15 * tail ** 3 * Math.sin(phase * 3.97)
      data[Math.round(start * rate) + i] +=
        volume * (1 - Math.exp(-t * 60)) * tail * note
    }
  }
  strike(1.8, 440, 0.036, 1.5)
  strike(4.6, 349.23, 0.027, 1.8)
  strike(9, 329.63, 0.025, 1.6)
  strike(17, 880, 0.012, 0.12)
  strike(17.42, 880, 0.01, 0.12)
  strike(18.6, 830.61, 0.009, 0.26)
  strike(23, 293.66, 0.032, 1.9)
  strike(26.4, 466.16, 0.018, 1.2)
  strike(29, 440, 0.019, 1.25)
  const bells = context.createBufferSource()
  bells.buffer = phrase
  bells.loop = true
  modulate(bells.detune, 0.18, 5)
  bells.connect(master)
  const delay = context.createDelay()
  delay.delayTime.value = 0.68
  const feedback = context.createGain()
  feedback.gain.value = 0.39
  const lowpass = context.createBiquadFilter()
  lowpass.frequency.value = 1250
  bells.connect(delay).connect(lowpass).connect(feedback)
  feedback.connect(delay)
  feedback.connect(master)
  bells.start()
  return { context, master }
}

let sound: ReturnType<typeof createSoundscape> | undefined
let stop: number | undefined
let playing = false

export async function toggleSound() {
  sound ??= createSoundscape()
  const { context, master } = sound
  window.clearTimeout(stop)
  await context.resume()
  playing = !playing
  master.gain.setTargetAtTime(
    playing ? 1 : 0,
    context.currentTime,
    playing ? 0.65 : 0.08,
  )
  if (!playing) stop = window.setTimeout(() => void context.suspend(), 600)
  return playing
}
