import { useEffect, useRef, useState, type FC } from 'react'
import { usePikkuFetch } from '@pikku/react'
import { PackageCheck } from 'lucide-react'
import type { StreamOrderPreparationOutput } from '@sdk/api/contract/rpc/pikku-rpc-wirings-map.gen.d.js'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { Alert } from './ui/alert'
import { Button } from './ui/button'

type Frame = StreamOrderPreparationOutput

/**
 * The order-preparation stream, read the way it is wired: `GET
 * /orders/:orderId/preparation` with `sse: true`, one frame per picked line.
 *
 * Opened on request rather than on mount — following a packing run is something
 * a shopper chooses to watch, and an open stream per page view is a connection
 * held for nobody. The provider's fetch client opens it, so the session cookie
 * and server URL are the same ones every RPC uses.
 */
export const PackingProgress: FC<{ orderId: string }> = ({ orderId }) => {
  useLocale()
  const pikkuFetch = usePikkuFetch()
  const [frame, setFrame] = useState<Frame | null>(null)
  const [following, setFollowing] = useState(false)
  const [failed, setFailed] = useState(false)
  const stream = useRef<{ close: () => void } | null>(null)

  useEffect(() => () => stream.current?.close(), [])

  const follow = () => {
    stream.current?.close()
    setFailed(false)
    setFrame(null)
    setFollowing(true)
    stream.current = pikkuFetch.subscribeToSSE<Frame>(
      `/orders/${encodeURIComponent(orderId)}/preparation`,
      (next) => {
        setFrame(next)
        if (next.status === 'complete' || (next.total > 0 && next.picked >= next.total)) {
          stream.current?.close()
          setFollowing(false)
        }
      },
      () => {
        setFailed(true)
        setFollowing(false)
      },
    )
  }

  const done = frame !== null && (frame.status === 'complete' || frame.picked >= frame.total)
  const percent = frame && frame.total > 0 ? Math.round((frame.picked / frame.total) * 100) : 0
  const itemName = frame?.itemName ?? null

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{m.order__prep_body()}</p>

      {frame ? (
        <div className="flex flex-col gap-2" aria-live="polite">
          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={frame.total}
            aria-valuenow={frame.picked}
            aria-valuetext={m.order__prep_progress({ picked: frame.picked, total: frame.total })}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div
              className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="flex items-center gap-1.5 font-medium">
              {done ? <PackageCheck aria-hidden className="size-4 text-teal-600 dark:text-teal-400" /> : null}
              {done
                ? m.order__prep_done()
                : itemName
                  ? m.order__prep_current({ item: asI18n(itemName) })
                  : m.order__prep_progress({ picked: frame.picked, total: frame.total })}
            </span>
            <span className="text-muted-foreground tabular-nums">
              {m.order__prep_progress({ picked: frame.picked, total: frame.total })}
            </span>
          </div>
        </div>
      ) : null}

      {failed ? <Alert tone="warning">{m.order__prep_failed()}</Alert> : null}

      {!following && !done ? (
        <Button variant="outline" size="sm" className="w-fit" onClick={follow}>
          {m.order__prep_watch()}
        </Button>
      ) : null}
      {following && !frame ? (
        <Button variant="outline" size="sm" className="w-fit" loading>
          {m.order__prep_watch()}
        </Button>
      ) : null}
    </div>
  )
}
