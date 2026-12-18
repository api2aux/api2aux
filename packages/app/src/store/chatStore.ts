import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { UIMessage, ChatConfig, CallLogEntry } from '../services/llm/types'
import { getProvider } from '../services/llm/providers/registry'

/** A data-changing tool call waiting for the user's approval */
export interface PendingWrite {
  method: string
  url: string
  args: Record<string, unknown>
  resolve: (approved: boolean) => void
}

const SESSION_KEY = 'api2aux-chat-key'

interface ChatState {
  /** Whether the chat panel is open */
  open: boolean
  setOpen: (open: boolean) => void
  toggle: () => void

  /** Chat messages for current session */
  messages: UIMessage[]
  addMessage: (message: UIMessage) => void
  updateMessage: (id: string, updates: Partial<UIMessage>) => void
  clearMessages: () => void

  /** The API URL this chat session belongs to (base URL without query params) */
  chatApiUrl: string
  setChatApiUrl: (url: string) => void

  /** LLM configuration (persisted) */
  config: ChatConfig
  setConfig: (config: Partial<ChatConfig>) => void

  /** Keep the LLM API key in localStorage instead of only for this tab */
  rememberApiKey: boolean
  setRememberApiKey: (remember: boolean) => void

  /** Chat panel width as percentage (persisted) */
  panelSize: number
  setPanelSize: (size: number) => void

  /** Whether a request is in flight */
  sending: boolean
  setSending: (sending: boolean) => void

  /** API response cache (session-only, not persisted) */
  apiCacheEnabled: boolean
  apiCache: Map<string, unknown>
  setApiCacheEnabled: (enabled: boolean) => void
  clearApiCache: () => void

  /** Write awaiting approval (session-only, not persisted) */
  pendingWrite: PendingWrite | null
  requestWriteApproval: (write: Omit<PendingWrite, 'resolve'>) => Promise<boolean>
  resolvePendingWrite: (approved: boolean) => void

  /** Debug call log (session-only, not persisted) */
  callLog: CallLogEntry[]
  addCallLogEntry: (entry: CallLogEntry) => void
  clearCallLog: () => void
}

export const useChatStore = create<ChatState>()(
  persist(
    (set, get) => ({
      open: false,
      messages: [],
      chatApiUrl: '',
      config: {
        apiKey: sessionStorage.getItem(SESSION_KEY) ?? '',
        model: getProvider('openrouter')?.models[0]?.value ?? 'anthropic/claude-haiku',
        provider: 'openrouter',
      },
      panelSize: 30,
      sending: false,
      apiCacheEnabled: true,
      apiCache: new Map(),

      setOpen: (open) => set({ open }),
      toggle: () => set((s) => ({ open: !s.open })),

      addMessage: (message) => set((s) => ({
        messages: [...s.messages, message],
      })),
      updateMessage: (id, updates) => set((s) => ({
        messages: s.messages.map((m) =>
          m.id === id ? { ...m, ...updates } : m
        ),
      })),
      clearMessages: () => set({ messages: [], chatApiUrl: '' }),
      setChatApiUrl: (chatApiUrl) => set({ chatApiUrl }),

      setConfig: (partial) => {
        if (partial.apiKey !== undefined) sessionStorage.setItem(SESSION_KEY, partial.apiKey)
        set((s) => ({ config: { ...s.config, ...partial } }))
      },
      rememberApiKey: false,
      setRememberApiKey: (rememberApiKey) => set({ rememberApiKey }),
      setPanelSize: (panelSize) => set({ panelSize }),
      setSending: (sending) => set({ sending }),
      setApiCacheEnabled: (apiCacheEnabled) => set({ apiCacheEnabled }),
      clearApiCache: () => set({ apiCache: new Map() }),
      pendingWrite: null,
      requestWriteApproval: (write) => {
        // Only one approval can be on screen; a newer request declines the older one
        get().resolvePendingWrite(false)
        return new Promise((resolve) => set({ pendingWrite: { ...write, resolve } }))
      },
      resolvePendingWrite: (approved) => {
        const pending = get().pendingWrite
        if (!pending) return
        set({ pendingWrite: null })
        pending.resolve(approved)
      },
      callLog: [],
      addCallLogEntry: (entry) => set((s) => {
        const log = [...s.callLog, entry]
        // Cap at 500 entries to prevent unbounded memory growth in long sessions
        if (log.length > 500) {
          console.info(`[chat] Call log truncated from ${log.length} to 500 entries`)
          return { callLog: log.slice(-500) }
        }
        return { callLog: log }
      }),
      clearCallLog: () => set({ callLog: [] }),
    }),
    {
      name: 'api2aux-chat',
      version: 5,
      // v4 always wrote the key to localStorage: keep it for this tab only
      migrate: (persisted, version) => {
        const state = persisted as { config?: ChatConfig }
        if (version === 4 && state.config?.apiKey) {
          sessionStorage.setItem(SESSION_KEY, state.config.apiKey)
          return { ...state, config: { ...state.config, apiKey: '' } }
        }
        // Older shapes are discarded, as before
        return version === 4 ? state : {}
      },
      merge: (persisted, current) => {
        const saved = persisted as Partial<ChatState> | undefined
        if (!saved?.config) return { ...current, ...saved }
        const apiKey = saved.config.apiKey || sessionStorage.getItem(SESSION_KEY) || ''
        return { ...current, ...saved, config: { ...saved.config, apiKey } }
      },
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        config: state.rememberApiKey ? state.config : { ...state.config, apiKey: '' },
        rememberApiKey: state.rememberApiKey,
        panelSize: state.panelSize,
        apiCacheEnabled: state.apiCacheEnabled,
      }),
    }
  )
)
