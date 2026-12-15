import type { MissionId } from '../missions/core'

export interface AudioSettings {
  music: number
  ambient: number
  effects: number
}
export type Signal = 'select' | 'switch' | 'start' | 'repair' | 'warning' | 'fault' | 'turn' | 'radio' | 'win' | 'lose'

const profiles = {
  christmas: {tone:[48.9,73.4,49],filter:440,noise:.036},
  power: {tone:[38,57,60],filter:760,noise:.016},
  whiteout: {tone:[33,49.5,36],filter:580,noise:.09},
  signal: {tone:[55,82.4,109],filter:2100,noise:.047},
  shelter: {tone:[41.2,61.7,43.6],filter:320,noise:.027},
}
const dispatch = {tone:[43.65,65.4,54.5],filter:1140,noise:.012}

class DispatchAudio {
  private context?: AudioContext
  private music?: GainNode
  private ambient?: GainNode
  private effects?: GainNode
  private noise?: GainNode
  private filter?: BiquadFilterNode
  private voices: OscillatorNode[] = []
  private profile: MissionId | null = null
  private enabled = false
  private settings: AudioSettings = {music: 22, ambient: 35, effects: 60}

  start() {
    try {
      if (!this.context) {
        this.context = new AudioContext()
        this.build()
        if (this.profile) this.scene(this.profile)
      }
      this.enabled = true
      void this.context.resume().catch(() => undefined)
      this.set(this.settings)
    } catch {
      this.enabled = false
    }
  }

  private build() {
    const context = this.context
    if (!context) return
    this.music = context.createGain()
    this.ambient = context.createGain()
    this.effects = context.createGain()
    this.music.connect(context.destination)
    this.ambient.connect(context.destination)
    this.effects.connect(context.destination)
    for (const [frequency, volume, destination] of [[43.65, .025, this.music], [65.4, .012, this.music], [54.5, .026, this.ambient]] as const) {
      const instrument = context.createOscillator()
      const voice = context.createGain()
      instrument.type = frequency === 54.5 ? 'triangle' : 'sine'
      instrument.frequency.value = frequency
      voice.gain.value = volume
      instrument.connect(voice)
      voice.connect(destination)
      instrument.start()
      this.voices.push(instrument)
    }
    const buffer = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
    const sample = buffer.getChannelData(0)
    for (let i = 0; i < sample.length; i++) sample[i] = Math.random() * 2 - 1
    const ambientNoise = context.createBufferSource()
    ambientNoise.buffer = buffer
    ambientNoise.loop = true
    const filter = context.createBiquadFilter()
    this.filter = filter
    filter.type = 'lowpass'
    filter.frequency.value = 1140
    this.noise = context.createGain()
    this.noise.gain.value = .012
    ambientNoise.connect(filter).connect(this.noise).connect(this.ambient)
    ambientNoise.start()
  }

  set(settings: AudioSettings) {
    this.settings = settings
    if (!this.context || !this.music || !this.ambient || !this.effects) return
    const time = this.context.currentTime
    this.music.gain.setTargetAtTime(settings.music / 100, time, .15)
    this.ambient.gain.setTargetAtTime(settings.ambient / 100, time, .15)
    this.effects.gain.setTargetAtTime(settings.effects / 100, time, .03)
  }

  scene(id: MissionId | null) {
    this.profile = id
    if (!this.context) return
    const time = this.context.currentTime
    const profile = id ? profiles[id] : dispatch
    this.voices.forEach((voice,i) => voice.frequency.setTargetAtTime(profile.tone[i],time,.2))
    this.filter?.frequency.setTargetAtTime(profile.filter,time,.25)
    this.noise?.gain.setTargetAtTime(profile.noise,time,.35)
  }

  storm(active: boolean) {
    if (!this.profile && this.context && this.noise) this.noise.gain.setTargetAtTime(active ? .085 : .012, this.context.currentTime, .35)
  }

  mechanical(hz:number, pan=0, duration=.16, ambient=false) {
    const c=this.context,out=ambient?this.ambient:this.effects
    if(!this.enabled||!c||!out)return
    const osc=c.createOscillator(),gain=c.createGain(),stereo=c.createStereoPanner()
    stereo.pan.value=pan
    osc.type=hz<200?'sawtooth':'sine'
    osc.frequency.value=hz
    osc.frequency.exponentialRampToValueAtTime(hz*(ambient?1.42:.58),c.currentTime+duration)
    gain.gain.value=ambient?.035:.105
    gain.gain.exponentialRampToValueAtTime(.0001,c.currentTime+duration)
    osc.connect(gain).connect(stereo).connect(out)
    osc.start()
    osc.stop(c.currentTime+duration)
  }

  play(kind: Signal) {
    if (!this.enabled || !this.context || !this.effects) return
    const sequence: Record<Signal, number[]> = {
      select:[480], switch:[260,410], start:[110,165,220], repair:[210,420,525], warning:[610,505],
      fault:[230,165,72], turn:[380,560], radio:[610,660,610], win:[196,247,294,392], lose:[280,222,140]
    }
    const context = this.context
    const duration = kind === 'win' || kind === 'lose' ? .30 : .12
    sequence[kind].forEach((frequency, index) => {
      const begin = context.currentTime + index * duration * .63
      const end = begin + duration
      const instrument = context.createOscillator()
      const gain = context.createGain()
      instrument.type = kind === 'fault' || kind === 'radio' ? 'triangle' : 'sine'
      instrument.frequency.value = frequency
      gain.gain.setValueAtTime(.0001, begin)
      gain.gain.exponentialRampToValueAtTime(.17, begin + .012)
      gain.gain.exponentialRampToValueAtTime(.0001, end)
      instrument.connect(gain)
      gain.connect(this.effects!)
      instrument.start(begin)
      instrument.stop(end)
      instrument.onended = () => { instrument.disconnect(); gain.disconnect() }
    })
  }
}

export const dispatchAudio = new DispatchAudio()
