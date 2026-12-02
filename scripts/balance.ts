import { balanceStep, STRATEGIES } from '../src/balance'
import { newGame, type Difficulty } from '../src/engine'

const trials = Number(process.argv[2] ?? 4)
const report = []
for (const difficulty of ['easy', 'normal', 'hard'] as Difficulty[]) {
  for (const strategy of STRATEGIES) {
    const results = []
    const reasons: Record<string, number> = {}
    for (let i = 0; i <= trials; i++) {
      const initial = newGame({
        mode: i === 0 ? 'campaign' : 'crisis',
        seed: i === 0 ? 72 : i * 4093 + 17,
        difficulty,
      })
      let state = initial
      while (state.status === 'playing' || state.status === 'upgrade') {
        const next = balanceStep(state, strategy)
        if (next === state) throw new Error('Balance run stalled')
        state = next
      }
      if (state.reason)
        reasons[state.reason.en] = (reasons[state.reason.en] ?? 0) + 1
      results.push({
        turn: state.turn,
        won: state.status === 'won',
        accidents: state.stats.accidents,
        stability: state.stability,
      })
    }
    const avg = (values: number[]) =>
      Math.round(
        (values.reduce((sum, n) => sum + n, 0) * 10) / results.length,
      ) / 10
    report.push({
      difficulty,
      strategy,
      runs: results.length,
      wins: results.filter((r) => r.won).length,
      campaignWon: results[0].won,
      meanTurns: avg(results.map((r) => r.turn)),
      meanFaults: avg(results.map((r) => r.accidents)),
      meanStability: avg(results.map((r) => r.stability)),
      reasons,
    })
  }
}
process.stdout.write(JSON.stringify(report, null, 2) + '\n')
