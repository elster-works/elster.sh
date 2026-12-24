// The drone drifts independently of the repeating phrase each station sends.
// Static and a carrier whistle take over as the dial moves off a station.
const RATE = 16000

type Strike = [start: number, hz: number, volume: number, decay: number]

interface Program {
  length: number
  /** Raises the drone, in cents. */
  lift: number
  strikes: Strike[]
  /** Frequency ratios of the two upper partials. */
  partials: [number, number]
}

const programs: Record<string, Program> = {
  elster: {
    length: 41,
    lift: 0,
    partials: [2.013, 3.97],
    strikes: [
      [1.8, 440, 0.036, 1.5],
      [4.6, 349.23, 0.027, 1.8],
      [9, 329.63, 0.025, 1.6],
      [17, 880, 0.012, 0.12],
      [17.42, 880, 0.01, 0.12],
      [18.6, 830.61, 0.009, 0.26],
      [23, 293.66, 0.032, 1.9],
      [26.4, 466.16, 0.018, 1.2],
      [29, 440, 0.019, 1.25],
    ],
  },
  // Funkbild and Sync share a transmission.
  funkbild: {
    length: 16,
    lift: 300,
    partials: [2, 3],
    strikes: [
      0.23, 0.35, 0.4, 0, 0.83, 0.5, 0.28, 0.29, 0.28, 0.26, 0.14, 0.05,
    ].flatMap((width, line): Strike[] => [
      [line, 600, 0.011, 0.03],
      [line + 0.14, 750 + 400 * width, 0.009, 0.15],
    ]),
  },
  seven: { length: 0, lift: -700, partials: [1, 1], strikes: [] },
}

const MORSE: Record<string, string> = {
  A: ".-",
  C: "-.-.",
  E: ".",
  F: "..-.",
  N: "-.",
  O: "---",
  R: ".-.",
  S: "...",
  T: "-",
  V: "...-",
}

function renderPhrase(context: AudioContext, program: Program) {
  if (!program.length) return renderMorse(context, "SEVEN FOR A SECRET")
  const phrase = context.createBuffer(1, RATE * program.length, RATE)
  const data = phrase.getChannelData(0)
  const [second, third] = program.partials
  // Render the struck tones once. Slightly sharp upper partials decay first.
  for (const [start, hz, volume, decay] of program.strikes) {
    const first = Math.round(start * RATE)
    for (let i = 0; i < 9 * decay * RATE; i++) {
      const t = i / RATE
      const phase = 2 * Math.PI * hz * t + 0.16 * Math.sin(4 * t)
      const tail = Math.exp(-t / decay)
      const note =
        Math.sin(phase) +
        0.29 * tail * Math.sin(phase * second) +
        0.15 * tail ** 3 * Math.sin(phase * third)
      data[(first + i) % data.length] +=
        volume * (1 - Math.exp(-t * 60)) * tail * note
    }
  }
  return phrase
}

function renderMorse(context: AudioContext, text: string) {
  const unit = 0.11
  const marks: [start: number, length: number][] = []
  let at = 6
  for (const word of text.split(" ")) {
    for (const letter of word) {
      for (const mark of MORSE[letter]) {
        const length = mark === "-" ? 3 : 1
        marks.push([at, length])
        at += length + 1
      }
      at += 2
    }
    at += 4
  }
  const phrase = context.createBuffer(
    1,
    Math.ceil((at + 24) * unit * RATE),
    RATE,
  )
  const data = phrase.getChannelData(0)
  for (const [start, length] of marks) {
    const first = Math.round(start * unit * RATE)
    const count = Math.round(length * unit * RATE)
    for (let i = 0; i < count; i++) {
      const edge = Math.min(1, i / 90, (count - i) / 90)
      data[first + i] =
        0.02 * edge * Math.sin((2 * Math.PI * 587.33 * i) / RATE)
    }
  }
  return phrase
}

function createSoundscape() {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.value = 0
  master.connect(context.destination)
  // The meter hears what the speakers do, including the fades.
  const analyser = context.createAnalyser()
  analyser.fftSize = 4096
  analyser.smoothingTimeConstant = 0
  master.connect(analyser)
  // Everything a station sends fades with the signal. The static does not.
  const carrier = context.createGain()
  carrier.connect(master)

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
  const drone: AudioParam[] = []
  for (const [frequency, volume, rate, pan] of voices) {
    const tone = context.createOscillator()
    tone.frequency.value = frequency
    const level = context.createGain()
    level.gain.value = volume
    const position = context.createStereoPanner()
    position.pan.value = pan
    modulate(tone.detune, rate * 4, 6)
    modulate(level.gain, rate, volume * 0.78)
    tone.connect(level).connect(position).connect(carrier)
    drone.push(tone.frequency)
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

  const whistle = context.createOscillator()
  const pitch = context.createGain()
  pitch.gain.value = 0
  whistle.connect(pitch).connect(master)
  whistle.start()

  const bells = context.createGain()
  bells.connect(carrier)
  const channels = Object.entries(programs).map(([id, program]) => {
    const source = context.createBufferSource()
    source.buffer = renderPhrase(context, program)
    source.loop = true
    if (program.length) modulate(source.detune, 0.18, 5)
    const channel = context.createGain()
    channel.gain.value = 0
    source.connect(channel).connect(bells)
    source.start()
    return { id, gain: channel.gain }
  })
  const delay = context.createDelay()
  delay.delayTime.value = 0.68
  const feedback = context.createGain()
  feedback.gain.value = 0.39
  const lowpass = context.createBiquadFilter()
  lowpass.frequency.value = 1250
  bells.connect(delay).connect(lowpass).connect(feedback)
  feedback.connect(delay)
  feedback.connect(carrier)

  function tune({ station, signal, offset }: Reception) {
    const now = context.currentTime
    const loss = 1 - signal
    carrier.gain.setTargetAtTime(signal ** 2, now, 0.05)
    level.gain.setTargetAtTime(0.014 + loss * 0.05, now, 0.05)
    // Two carriers beat at the difference between them, so the whistle falls
    // to silence as the dial reaches the station.
    whistle.frequency.setTargetAtTime(60 + Math.abs(offset) * 9, now, 0.02)
    pitch.gain.setTargetAtTime(signal * loss * 0.05, now, 0.04)
    const id = station === "funkbild-sync" ? "funkbild" : station
    for (const channel of channels)
      channel.gain.setTargetAtTime(channel.id === id ? 1 : 0, now, 0.12)
    const ratio = 2 ** (programs[id].lift / 1200)
    for (const [index, frequency] of drone.entries())
      frequency.setTargetAtTime(voices[index][0] * ratio, now, 0.2)
  }
  return { context, master, analyser, tune }
}

export interface Reception {
  station: string
  /** 0 between stations, 1 on one. */
  signal: number
  /** Distance to the station in kHz. */
  offset: number
}

let sound: ReturnType<typeof createSoundscape> | undefined
let stop: number | undefined
let playing = false
let reception: Reception = { station: "elster", signal: 1, offset: 0 }

export function tuneSound(next: Reception) {
  reception = next
  if (playing) sound?.tune(next)
}

// Bands widen with pitch, from the lowest drone up to the top of the static.
const FLOOR = -72
const CEILING = -30
let spectrum: Float32Array<ArrayBuffer> | undefined

/** Loudness of each band from 0 to 1, or nothing while the sound is off. */
export function readLevels(bands: number) {
  if (!playing || !sound) return
  const { analyser, context } = sound
  spectrum ??= new Float32Array(analyser.frequencyBinCount)
  analyser.getFloatFrequencyData(spectrum)
  const width = context.sampleRate / analyser.fftSize
  const edge = (band: number) =>
    Math.round((45 * (2500 / 45) ** (band / bands)) / width)
  return Array.from({ length: bands }, (_, band) => {
    let power = 0
    for (let bin = edge(band); bin < edge(band + 1); bin++)
      power += 10 ** (spectrum![bin] / 10)
    const level = (10 * Math.log10(power) - FLOOR) / (CEILING - FLOOR)
    return Math.min(1, Math.max(0, level))
  })
}

export async function toggleSound() {
  sound ??= createSoundscape()
  const { context, master } = sound
  window.clearTimeout(stop)
  await context.resume()
  playing = !playing
  sound.tune(reception)
  master.gain.setTargetAtTime(
    playing ? 1 : 0,
    context.currentTime,
    playing ? 0.65 : 0.08,
  )
  if (!playing) stop = window.setTimeout(() => void context.suspend(), 600)
  return playing
}
