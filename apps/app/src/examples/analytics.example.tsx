import { createAnalytics, createPikku, PikkuProvider, usePikkuAnalytics } from '@pikku/react'
import { PikkuFetch } from '@sdk/api/pikku-fetch.gen'
import { PikkuRPC } from '@sdk/api/pikku-rpc.gen'
import type { ReactNode } from 'react'
import type { AnalyticsEvent } from '@project/functions-sdk/types'

// @snippet start an-provider
const pikku = {
  ...createPikku(PikkuFetch, PikkuRPC, { serverUrl: '/api' }),
  // createPikku does not add one: usePikkuAnalytics throws without it
  analytics: createAnalytics<AnalyticsEvent>({ endpoint: '/api/analytics' }),
}

export function App({ children }: { children: ReactNode }) {
  return <PikkuProvider pikku={pikku}>{children}</PikkuProvider>
}

export function SignUpDone() {
  const analytics = usePikkuAnalytics<AnalyticsEvent>()
  analytics.event('signed_up', {})
  return null
}
// @snippet end an-provider
