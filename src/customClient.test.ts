import { afterEach, beforeEach, expect, test, vi } from 'vitest'

vi.mock('./optionsStorage', () => ({ options: { excludeCommunicationDebugEvents: [] } }))

beforeEach(() => { vi.stubGlobal('window', globalThis) })
afterEach(() => { vi.unstubAllGlobals() })

test('packets arrive in FIFO order through the microtask queue', async () => {
  const { default: CustomChannelClient } = await import('./customClient')
  const server = new CustomChannelClient(true, '1.21.4')
  const client = new CustomChannelClient(false, '1.21.4')
  const got: number[] = []
  client.on('set_slot', ({ slot }) => got.push(slot))

  const queued: Array<() => void> = []
  vi.stubGlobal('queueMicrotask', (run: () => void) => queued.push(run))
  for (const slot of [1, 2, 3]) server.write('set_slot', { slot })
  while (queued.length) queued.shift()!()

  expect(got).toEqual([1, 2, 3])
})

test('a throwing handler does not lose packets queued after it', async () => {
  const { default: CustomChannelClient } = await import('./customClient')
  const server = new CustomChannelClient(true, '1.21.4')
  const client = new CustomChannelClient(false, '1.21.4')
  const got: number[] = []
  client.on('set_slot', ({ slot }) => {
    got.push(slot)
    if (slot === 1) throw new Error('handler failed')
  })

  const queued: Array<() => void> = []
  vi.stubGlobal('queueMicrotask', (run: () => void) => queued.push(run))
  for (const slot of [1, 2, 3]) server.write('set_slot', { slot })

  queued.shift()!()
  const rethrow = queued.shift()
  expect(got).toEqual([1, 2, 3])
  expect(rethrow).toBeDefined()
  expect(rethrow).toThrow('handler failed')
})
