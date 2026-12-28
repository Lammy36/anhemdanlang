import { createRequire } from 'node:module'
import { describe, expect, it } from 'vitest'

const require = createRequire(import.meta.url)
const mcData = require('minecraft-data')('1.21.4')
const { server: randomTicksServer } = require('../packages/flying-squid/dist/lib/modules/randomTicks.js')

const stateIdOf = (name: string, props: Record<string, any> = {}) => {
  const block = mcData.blocksByName[name]
  let offset = 0
  for (const state of block.states ?? []) {
    const values: string[] = state.values
      ? state.values.map(String)
      : state.type === 'bool'
        ? ['true', 'false']
        : Array.from({ length: state.num_values }, (_, i) => String(i))
    const raw = props[state.name]
    const want = raw === undefined ? (state.type === 'bool' ? 'false' : values[0]) : String(raw)
    const index = values.indexOf(want)
    offset = offset * state.num_values + (index < 0 ? 0 : index)
  }
  return block.minStateId + offset
}

const createHarness = () => {
  const blocks = new Map<string, any>()
  const key = (x: number, y: number, z: number) => `${x},${y},${z}`
  const air = { name: 'air', type: 0, boundingBox: 'empty', getProperties: () => ({}) }
  const set = (x: number, y: number, z: number, name: string, props: Record<string, any> = {}, boundingBox = 'block') => {
    blocks.set(key(x, y, z), { name, type: 1, boundingBox, getProperties: () => props })
  }
  const column = {
    minY: 0,
    worldHeight: 16,
    sections: [{}],
    getBlock (pos: any) {
      return blocks.get(key(pos.x, pos.y, pos.z)) ?? air
    },
    getSkyLight: () => 15,
    getBlockLight: () => 0
  }
  const serv: any = {
    mcData,
    on: () => { },
    randInt: (min: number) => min,
    randFloat: () => 0
  }
  randomTicksServer(serv)
  return { serv, column, set }
}

describe('random block ticks', () => {
  it('hydrates farmland near water and dries it without water', () => {
    const { serv, column, set } = createHarness()
    set(0, 0, 0, 'farmland', { moisture: 0 })
    set(1, 0, 0, 'water', { level: 0 }, 'empty')
    expect(serv.randomTickBlock(column, 0, 0, 0)).toBe(stateIdOf('farmland', { moisture: 7 }))

    set(1, 0, 0, 'air', {}, 'empty')
    set(0, 0, 0, 'farmland', { moisture: 7 })
    expect(serv.randomTickBlock(column, 0, 0, 0)).toBe(stateIdOf('farmland', { moisture: 6 }))
  })

  it('grows crops only when the random chance succeeds', () => {
    const { serv, column, set } = createHarness()
    set(0, 0, 0, 'farmland', { moisture: 7 })
    set(0, 1, 0, 'wheat', { age: 0 })
    expect(serv.randomTickBlock(column, 0, 1, 0)).toBe(stateIdOf('wheat', { age: 1 }))
    serv.randFloat = () => 1
    expect(serv.randomTickBlock(column, 0, 1, 0)).toBeUndefined()
  })

  it('decays isolated leaves and spreads grass to dirt', () => {
    const { serv, column, set } = createHarness()
    set(5, 5, 5, 'oak_leaves', { distance: 7, persistent: false, waterlogged: false })
    expect(serv.randomTickBlock(column, 5, 5, 5)).toBe(0)

    set(7, 0, 7, 'grass_block', { snowy: false })
    set(8, 0, 8, 'dirt')
    serv.randInt = (min: number) => min === -1 ? 1 : 0
    expect(serv.randomTickBlock(column, 7, 0, 7)).toEqual({ x: 8, y: 0, z: 8, stateId: stateIdOf('grass_block', { snowy: false }) })
  })

  it('advances sapling growth stage', () => {
    const { serv, column, set } = createHarness()
    set(0, 0, 0, 'oak_sapling', { stage: 0 })
    expect(serv.randomTickBlock(column, 0, 0, 0)).toBe(stateIdOf('oak_sapling', { stage: 1 }))
  })
})
