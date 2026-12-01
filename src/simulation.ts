import type { State, Line, Node } from './engine'

export interface Forecast {
  powered: string[]
  loads: Record<string, number>
  tripped: string[]
  heat: Record<string, number>
  charge: Record<string, number>
  fuel: number
  supplied: number
  demand: number
  stability: number
  trust: number
  threats: string[]
  batteryUsed: boolean
  batteryServed: string[]
  fuelSpent: number
  generated: number
  demandByNode: Record<string, number>
}

interface Dispatch {
  powered: string[]
  loads: Record<string, number>
  charge: Record<string, number>
  batteryServed: string[]
  fuelSpent: number
  generated: number
}

const isGenerator = (node: Node) =>
  node.kind === 'generator' || node.kind === 'reserve'

function dispatch(state: State, nodes: Node[], lines: Line[]): Dispatch {
  const adjacency = new Map(
    nodes.map((node) => [node.id, [] as { id: string; line: Line }[]]),
  )
  const nodeById = new Map(nodes.map((node) => [node.id, node]))
  const blocked = (id: string, port?: number) => {
    const node = nodeById.get(id)
    return (
      !node ||
      node.damaged ||
      (node.kind === 'junction' && port === node.rotation)
    )
  }
  for (const line of lines) {
    if (
      !line.enabled ||
      line.damaged ||
      blocked(line.a, line.aPort) ||
      blocked(line.b, line.bPort)
    )
      continue
    adjacency.get(line.a)?.push({ id: line.b, line })
    adjacency.get(line.b)?.push({ id: line.a, line })
  }
  const sources = nodes.filter(
    (node) => isGenerator(node) && node.active && !node.damaged,
  )
  const batteries = nodes.filter(
    (node) => node.kind === 'battery' && !node.damaged,
  )
  const remaining = new Map(sources.map((node) => [node.id, node.output ?? 0]))
  const charge = Object.fromEntries(
    nodes
      .filter((node) => node.kind === 'battery')
      .map((node) => [node.id, node.charge]),
  )
  const loads = Object.fromEntries(lines.map((line) => [line.id, 0]))
  const used = new Set<string>()
  const supplied = new Map<string, number>()
  const discharged = new Set<string>()
  const powered: string[] = []
  const batteryServed: string[] = []
  let fuelSpent = 0
  let generated = 0

  // Fuel is burned per five units actually delivered, so a lightly loaded
  // generator is cheaper to run. A source that delivers nothing costs nothing.
  const fuelCost = (id: string, amount: number) => {
    const node = nodeById.get(id)
    if (!node) return 0
    if (node.kind === 'generator') {
      if (state.upgrades.includes('efficiency') && state.turn % 3 === 0) return 0
    } else if (node.kind !== 'reserve') {
      return 0
    }
    const before = supplied.get(id) ?? 0
    return Math.ceil((before + amount) / 5) - Math.ceil(before / 5)
  }

  function route(target: string, amount: number, from: Set<string>) {
    const previous = new Map<string, { id: string; line: Line } | null>([
      [target, null],
    ])
    const queue = [target]
    for (let cursor = 0; cursor < queue.length; cursor++) {
      const current = queue[cursor]
      if (from.has(current)) {
        let step = previous.get(current)
        while (step) {
          loads[step.line.id] += amount
          step = previous.get(step.id)
        }
        return current
      }
      for (const next of adjacency.get(current) ?? []) {
        if (
          previous.has(next.id) ||
          next.line.capacity - loads[next.line.id] < amount
        )
          continue
        previous.set(next.id, { id: current, line: next.line })
        queue.push(next.id)
      }
    }
    return undefined
  }

  const eligible = (amount: number) =>
    new Set(
      sources
        .filter((node) => (remaining.get(node.id) ?? 0) >= amount)
        .filter(
          (node) =>
            fuelSpent + fuelCost(node.id, amount) <= state.fuel,
        )
        .map((node) => node.id),
    )

  function draw(id: string, amount: number) {
    fuelSpent += fuelCost(id, amount)
    used.add(id)
    supplied.set(id, (supplied.get(id) ?? 0) + amount)
    remaining.set(id, (remaining.get(id) ?? 0) - amount)
    generated += amount
  }

  const consumers = nodes.filter(
    (node) => (node.demand ?? 0) > 0 && !node.damaged,
  )
  consumers.sort(
    (a, b) =>
      b.priority - a.priority ||
      (state.upgrades.includes('dispatch') ? b.demand! - a.demand! : 0),
  )
  for (const node of consumers) {
    const amount = node.demand!
    const deliberate = new Set(
      batteries
        .filter(
          (battery) =>
            battery.batteryMode === 'discharge' && charge[battery.id] >= amount,
        )
        .map((battery) => battery.id),
    )
    const automatic = new Set(
      batteries
        .filter(
          (battery) =>
            battery.batteryMode === 'auto' && charge[battery.id] >= amount,
        )
        .map((battery) => battery.id),
    )
    const preferred = route(node.id, amount, deliberate)
    const source = preferred
      ? undefined
      : route(node.id, amount, eligible(amount))
    const battery =
      preferred ?? (source ? undefined : route(node.id, amount, automatic))
    if (source) draw(source, amount)
    if (battery) {
      charge[battery] -= amount
      discharged.add(battery)
      batteryServed.push(node.id)
    }
    if (source || battery) powered.push(node.id)
  }

  for (const battery of batteries) {
    if (battery.batteryMode !== 'auto' || discharged.has(battery.id)) continue
    const max = battery.capacity ?? 0
    // Charge from generation already dispatched to the city.
    while (charge[battery.id] < max) {
      const source = route(
        battery.id,
        1,
        new Set([...used].filter((id) => (remaining.get(id) ?? 0) > 0)),
      )
      if (!source) break
      draw(source, 1)
      charge[battery.id] += 1
    }
  }

  return { powered, loads, charge, fuelSpent, batteryServed, generated }
}

export function simulateNetwork(state: State, nodes: Node[], lines: Line[]) {
  const tripped: string[] = []
  const heat: Record<string, number> = {}
  const cooling = state.upgrades.includes('cooling') ? 2 : 1
  const maxHeat = 3 + Number(state.upgrades.includes('cables'))
  let current = lines
  let result = dispatch(state, nodes, current)
  while (true) {
    const failures: string[] = []
    for (const line of current) {
      if (tripped.includes(line.id)) continue
      const loaded = result.loads[line.id]
      const saturated = loaded === line.capacity
      const next = saturated ? line.heat + 1 : Math.max(0, line.heat - cooling)
      heat[line.id] = next
      if (next >= maxHeat && saturated && !line.protected)
        failures.push(line.id)
      if (line.protected) heat[line.id] = Math.min(next, maxHeat - 1)
    }
    if (failures.length === 0) break
    tripped.push(...failures)
    current = current.map((line) =>
      failures.includes(line.id)
        ? { ...line, damaged: true, enabled: false }
        : line,
    )
    result = dispatch(state, nodes, current)
  }

  const consumers = nodes.filter((node) => (node.demand ?? 0) > 0)
  return {
    ...result,
    heat,
    tripped,
    supplied: consumers.reduce(
      (sum, node) =>
        sum + (result.powered.includes(node.id) ? node.demand! : 0),
      0,
    ),
    demand: consumers.reduce((sum, node) => sum + node.demand!, 0),
    demandByNode: Object.fromEntries(
      consumers.map((node) => [node.id, node.demand!]),
    ),
    batteryUsed: result.batteryServed.length > 0,
  }
}
