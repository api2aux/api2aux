import { describe, it, expect, beforeEach, vi } from 'vitest'

const stored = () => JSON.parse(localStorage.getItem('api2aux-chat')!).state.config.apiKey

async function load() {
  vi.resetModules()
  return (await import('./chatStore')).useChatStore
}

describe('chatStore API key storage', () => {
  beforeEach(() => {
    localStorage.clear()
    sessionStorage.clear()
  })

  it('keeps the key out of localStorage by default but survives a reload', async () => {
    const store = await load()
    store.getState().setConfig({ apiKey: 'sk-1' })
    expect(stored()).toBe('')
    expect((await load()).getState().config.apiKey).toBe('sk-1')
  })

  it('persists the key when the user opts in', async () => {
    const store = await load()
    store.getState().setRememberApiKey(true)
    store.getState().setConfig({ apiKey: 'sk-2' })
    expect(stored()).toBe('sk-2')
  })

  it('moves a key saved by the previous version out of localStorage', async () => {
    localStorage.setItem('api2aux-chat', JSON.stringify({
      version: 4,
      state: { config: { apiKey: 'sk-old', model: 'm', provider: 'openrouter' } },
    }))
    const store = await load()
    expect(store.getState().config.apiKey).toBe('sk-old')
    expect(stored()).toBe('')
  })
})
