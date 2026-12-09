import { useState } from 'react'
import { ChevronRight, TriangleAlert } from 'lucide-react'
import { asI18n } from '@pikku/react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { cn } from '@/lib/utils'
import { Button } from './ui/button'

// Router-level error boundary (wired as the router's defaultErrorComponent). In
// dev it reveals the raw error in an expandable section — agents watch for this
// while iterating — while production stays a calm, generic message.
export function DefaultErrorPage({ error }: { error: unknown }) {
  useLocale()
  const [open, setOpen] = useState(false)
  const detail = error instanceof Error ? (error.stack ?? error.message) : String(error)

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div role="alert" className="flex w-full max-w-[33.75rem] flex-col items-center gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-orange-500/12 text-orange-600 dark:bg-orange-400/15 dark:text-orange-400">
          <TriangleAlert aria-hidden size={28} />
        </div>
        <h1 className="text-center text-2xl font-semibold tracking-[-0.02em]">{m.error__title()}</h1>
        <p className="text-center text-sm text-muted-foreground">{m.error__hint()}</p>
        <Button variant="secondary" onClick={() => window.location.reload()}>
          {m.error__retry()}
        </Button>
        {import.meta.env.DEV && detail ? (
          <div className="flex w-full flex-col gap-1.5">
            <Button
              variant="ghost"
              size="sm"
              className="self-start text-muted-foreground"
              aria-expanded={open}
              onClick={() => setOpen((v) => !v)}
            >
              <ChevronRight
                aria-hidden
                className={cn('size-3.5 transition-transform duration-150', open && 'rotate-90')}
              />
              {m.error__details()}
            </Button>
            {open ? (
              <pre className="m-0 max-h-80 overflow-auto rounded-md border bg-muted p-3 font-mono text-xs leading-normal break-words whitespace-pre-wrap">
                {asI18n(detail)}
              </pre>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  )
}
