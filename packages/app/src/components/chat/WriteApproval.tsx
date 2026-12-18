import { useChatStore } from '../../store/chatStore'
import { methodColorClass } from '../../lib/method-colors'

/** Asks the user to approve a data-changing call the assistant wants to make. */
export function WriteApproval() {
  const pending = useChatStore((s) => s.pendingWrite)
  const resolve = useChatStore((s) => s.resolvePendingWrite)

  if (!pending) return null

  return (
    <div role="alertdialog" aria-label="Approve API action" className="mx-3 mb-2 p-3 rounded-md border border-amber-500/50 bg-amber-500/10 text-xs space-y-2">
      <p className="font-medium text-foreground">This action can change data. Run it?</p>
      <p className="font-mono break-all">
        <span className={`font-bold mr-2 ${methodColorClass(pending.method)}`}>{pending.method}</span>
        {pending.url}
      </p>
      {Object.keys(pending.args).length > 0 && (
        <pre className="bg-muted rounded p-2 text-[11px] font-mono whitespace-pre-wrap break-all max-h-40 overflow-auto">
          {JSON.stringify(pending.args, null, 2)}
        </pre>
      )}
      <div className="flex gap-2 justify-end">
        <button onClick={() => resolve(false)} className="px-3 py-1 rounded border border-border bg-background hover:bg-muted">
          Cancel
        </button>
        <button onClick={() => resolve(true)} className="px-3 py-1 rounded bg-primary text-primary-foreground hover:bg-primary/90 font-medium">
          Run
        </button>
      </div>
    </div>
  )
}
