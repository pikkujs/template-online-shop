import { useEffect, useState, type FC } from 'react'
import { Badge } from './ui/badge'
import { Card, CardTitle } from './ui/card'
import { m, asI18n } from '@/i18n/messages'
import { apiUrl } from '@/lib/env'
import { useLocale } from '@/i18n/config'

/**
 * The channel, which nothing ever opened.
 *
 * `subscribeToOrder` was wired to a channel with a connect handler, a disconnect handler and
 * an event-hub subscription — the whole realtime surface — and no client ever
 * connected. A websocket with no subscriber is a feature that exists only in
 * the code.
 *
 * A native `WebSocket` rather than the generated `PikkuWebSocket`: that client
 * imports `@pikku/websocket`, which is not a dependency of this template, so it
 * cannot be built against as shipped. Worth fixing upstream; in the meantime
 * the wire protocol is a JSON action and needs no client at all.
 *
 * It subscribes to nothing: `subscribeToOrder` only lets a customer follow their
 * own order, and this panel has no order of its own.
 *
 * Renders payloads verbatim. The point of the panel is that the connection is
 * real and events arrive, not that this template knows what each one means.
 */
export const LiveFeed: FC = () => {
  useLocale()
  const [events, setEvents] = useState<string[]>([])
  const [connected, setConnected] = useState(false)

  useEffect(() => {
    const url = `${apiUrl().replace(/^http/, 'ws')}/orders/status`
    let socket: WebSocket
    try {
      socket = new WebSocket(url)
    } catch {
      return
    }

    socket.addEventListener('open', () => setConnected(true))
    socket.addEventListener('message', (event) => {
      setEvents((previous) => [String(event.data), ...previous].slice(0, 8))
    })
    socket.addEventListener('close', () => setConnected(false))
    // Errors are expected when nothing is listening; the badge already says so.
    socket.addEventListener('error', () => setConnected(false))

    return () => {
      // Closing the socket also drops its event hub subscriptions.
      socket.close()
    }
  }, [])

  return (
    <Card className="flex flex-col gap-3 p-5">
      <div className="flex items-center justify-between gap-3">
        <CardTitle>{m.live__title()}</CardTitle>
        <Badge size="sm" tone={connected ? 'success' : 'neutral'}>
          {connected ? m.live__subtitle() : m.live__offline()}
        </Badge>
      </div>
      {events.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          {connected ? m.live__waiting() : m.live__offline()}
        </p>
      ) : (
        <ul aria-live="polite" className="flex flex-col gap-1">
          {events.map((event, index) => (
            <li key={index} className="truncate font-mono text-xs text-muted-foreground">
              {asI18n(event)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
