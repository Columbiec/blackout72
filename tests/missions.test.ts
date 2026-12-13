import { describe, expect, it } from 'vitest'
import { christmas } from '../src/missions/christmas'
import { power, previewPower } from '../src/missions/power'
import { signal } from '../src/missions/signal'
import { shelter } from '../src/missions/shelter'
import { route, whiteout } from '../src/missions/whiteout'
import type { MissionEngine, Run } from '../src/missions/core'

function play<S extends Run>(
  engine: MissionEngine<S>,
  actions: string[],
  seed = 1,
) {
  return actions.reduce(
    (state, action) => engine.step(state, action, seed),
    engine.init(seed),
  )
}

describe('mission outcome branches', () => {
  it('lets the family evacuate after hearing the broadcast, and punishes ignoring the cold', () => {
    const evacuated = play(christmas, [
      'radio',
      'seal',
      'seal',
      'shop',
      'heat',
      'rest',
      'help',
      'shop',
      'heat',
      'rest',
      'heat',
      'rest',
      'evacuate',
    ])
    expect(evacuated.ending?.title[1]).toBe('Evacuated')
    const waiting = play(christmas, Array(12).fill('rest'))
    expect(waiting.ending?.title[1]).toBe('No one came')
  })

  it('trips an overloaded feeder and cascades the loss through dependent sites', () => {
    const loaded = play(power, ['route:2:1'])
    expect(previewPower(loaded).powered.slice(0, 4)).toEqual([
      false,
      false,
      false,
      false,
    ])
    const tripped = power.step(loaded, 'commit', 1)
    expect(tripped.lines[0]).toBe(2)
    expect(tripped.reserve).toBe(53)
    const recovered = ['route:2:0', 'line:0', 'commit'].reduce(
      (s, op) => power.step(s, op, 1),
      tripped,
    )
    expect(recovered.stable).toBe(1)
    expect(recovered.reserve).toBe(61)
  })

  it('reaches either a rescue success or failure by following different field plans', () => {
    const seed = 12
    let s = whiteout.init(seed)
    const act = (op: string) => {
      s = whiteout.step(s, op, seed)
    }
    const drive = (i: number) => {
      if (route(s, i, seed).blocked) act(`clear:${i}`)
      act(`move:${i}`)
    }
    drive(1)
    act('search')
    drive(2)
    act('search')
    drive(1)
    drive(0)
    act('restock')
    drive(4)
    act('search')
    drive(8)
    act('search')
    drive(4)
    drive(0)
    act('finish')
    expect(s.rescued).toBeGreaterThanOrEqual(6)
    expect(s.ending?.title[1]).toBe('Operation complete')
    expect(play(whiteout, Array(24).fill('wait')).ending?.title[1]).toBe(
      'Operation failed',
    )
  })

  it('distinguishes a wrong accusation, the correct cause without proof and a lost radio', () => {
    expect(play(signal, ['theory:0', 'submit']).ending?.title[1]).toBe(
      'Wrong accusation',
    )
    expect(play(signal, ['theory:2', 'submit']).ending?.title[1]).toBe(
      'Cause without evidence',
    )
    const drained = play(signal, [
      'open:0',
      'open:1',
      ...Array(9).fill('check:0'),
    ])
    expect(drained.ending?.title[1]).toBe('Signal lost')
    expect(signal.step(drained, 'submit', 1)).toBe(drained)
  })

  it('can lose the shelter through prolonged neglect', () => {
    let s = shelter.init(0)
    for (let i = 0; i < 6; i++) s = shelter.step(s, `duty:${i}:0`, 0)
    for (let i = 0; i < 12 && !s.ending; i++) {
      if (s.event !== null) s = shelter.step(s, 'dispute:2', 0)
      s = shelter.step(s, 'commit', 0)
    }
    expect(s.ending?.title[1]).toBe('Shelter dissolved')
  })
})
