import { describe, it, expect, beforeEach, vi } from 'vitest'
import { generateToolName } from '@api2aux/tool-definition-builder'

vi.mock('@api2aux/api-invoke', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@api2aux/api-invoke')>()),
  executeOperation: vi.fn(async () => ({ data: { ok: true } })),
}))

import { executeOperation } from '@api2aux/api-invoke'
import { createToolExecutor } from './useChat'
import { useAppStore } from '../store/appStore'
import { useChatStore } from '../store/chatStore'

const op = (id: string, method: string, tags: string[] = []) =>
  ({ id, method, path: `/${id}`, parameters: [], tags })
const read = op('listPets', 'GET')
const write = op('deletePet', 'DELETE')

function setSpec(specFormat: string, operations: unknown[]) {
  useAppStore.setState({
    parsedSpec: { title: 't', version: '1', baseUrl: 'https://x.test', operations, authSchemes: [], specFormat } as never,
  })
}

const run = (operation: ReturnType<typeof op>) =>
  createToolExecutor('https://x.test/spec.json')(generateToolName(operation as never), {})

async function answer(approved: boolean) {
  await vi.waitFor(() => expect(useChatStore.getState().pendingWrite).not.toBeNull())
  useChatStore.getState().resolvePendingWrite(approved)
}

describe('chat write safety', () => {
  beforeEach(() => {
    vi.mocked(executeOperation).mockClear()
    useChatStore.getState().clearApiCache()
    setSpec('openapi-3', [read, write])
  })

  it('does not execute a declined write', async () => {
    const result = run(write)
    const rejected = expect(result).rejects.toThrow('declined')
    await answer(false)
    await rejected
    expect(executeOperation).not.toHaveBeenCalled()
  })

  it('asks every time and never serves writes from cache', async () => {
    for (let i = 0; i < 2; i++) {
      const result = run(write)
      await answer(true)
      await result
    }
    expect(executeOperation).toHaveBeenCalledTimes(2)
  })

  it('caches reads until a write happens', async () => {
    await run(read)
    await run(read)
    expect(executeOperation).toHaveBeenCalledTimes(1)

    const result = run(write)
    await answer(true)
    await result
    await run(read)
    expect(executeOperation).toHaveBeenCalledTimes(3)
  })

  it('treats GraphQL queries as reads and mutations as writes', async () => {
    const query = op('pets', 'POST', ['query'])
    const mutation = op('mutation_addPet', 'POST', ['mutation'])
    setSpec('graphql', [query, mutation])

    await run(query)
    expect(useChatStore.getState().pendingWrite).toBeNull()

    const result = run(mutation)
    await answer(true)
    await result
    expect(executeOperation).toHaveBeenCalledTimes(2)
  })
})
