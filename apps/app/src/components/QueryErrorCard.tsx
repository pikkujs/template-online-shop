import type { FC } from 'react'
import { Button } from './ui/button'
import { Card } from './ui/card'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

type Props = {
  /**
   * The error the query failed with. Read for its status, not rendered — a raw
   * server message is rarely something a reader can act on.
   */
  error: unknown
  onRetry: () => void
}

/** 403/401 mean the request was understood and refused; retrying changes nothing. */
const isForbidden = (error: unknown): boolean => {
  const status = (error as { status?: number; statusCode?: number } | null)?.status
  const statusCode = (error as { statusCode?: number } | null)?.statusCode
  return status === 403 || status === 401 || statusCode === 403 || statusCode === 401
}

/**
 * What a page shows when its data did not arrive.
 *
 * Without this, a failed query falls through to the loading branch and the page
 * shows skeletons forever — which reads as a slow network rather than a request
 * that already failed, so nobody retries and nobody reports it. A refused
 * request gets no retry button, because offering an action that cannot work is
 * worse than offering none.
 */
export const QueryErrorCard: FC<Props> = ({ error, onRetry }) => {
  useLocale()
  const forbidden = isForbidden(error)

  return (
    <Card role="alert" className="flex flex-col items-center gap-1.5 px-6 py-10 text-center">
      <p className="font-semibold">{m.list_error__title()}</p>
      <p className="max-w-[52ch] text-sm text-muted-foreground">
        {forbidden ? m.list_error__forbidden() : m.list_error__hint()}
      </p>
      {!forbidden && (
        <Button variant="outline" size="sm" className="mt-2" onClick={onRetry}>
          {m.error__retry()}
        </Button>
      )}
    </Card>
  )
}
