import { Compass } from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { Button } from './ui/button'

// Router-level not-found boundary (wired as the router's defaultNotFoundComponent
// and as the root route's notFoundComponent). Deliberately the same layout as
// DefaultErrorPage — the two are one page with different copy, and a user who
// hits both in a session should recognise the second.
//
// No error detail section here: an unmatched URL has nothing to inspect, and
// unlike a thrown error it is usually the user's typo rather than the app's bug.
export function DefaultNotFoundPage() {
  useLocale()

  return (
    <div className="flex min-h-svh items-center justify-center p-6">
      <div className="flex w-full max-w-[33.75rem] flex-col items-center gap-4">
        <div className="flex size-14 items-center justify-center rounded-full bg-blue-500/12 text-blue-600 dark:bg-blue-400/15 dark:text-blue-400">
          <Compass aria-hidden size={28} />
        </div>
        <h1 className="text-center text-2xl font-semibold tracking-[-0.02em]">{m.notfound__title()}</h1>
        <p className="text-center text-sm text-muted-foreground">{m.notfound__hint()}</p>
        {/* Link, not navigate() in an onClick: a not-found page is a plausible
            landing spot from a bad external link, and a real anchor keeps it
            usable (and crawlable) before hydration. */}
        <Button asChild variant="secondary">
          <Link to="/">{m.notfound__home()}</Link>
        </Button>
      </div>
    </div>
  )
}
