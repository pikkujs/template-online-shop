/** @jsxImportSource react */
// Framework-level samples, shown on pikku.dev as written: plain React, so the
// app's i18n gate (`@pikku/react/i18n-jsx`) is switched off for this file only.
import { createFeatureFlags, createPikku, PikkuProvider, useFeatureFlag, usePikkuFeatureFlags } from '@pikku/react'
import { PikkuFetch } from '@sdk/api/pikku-fetch.gen'
import { PikkuRPC } from '@sdk/api/pikku-rpc.gen'
import type { ReactNode } from 'react'
import type { FeatureFlagName } from '#pikku/scopes'

// @snippet start ff-react-provider
const pikku = {
  ...createPikku(PikkuFetch, PikkuRPC, { serverUrl: '/api' }),
  // createPikku does not add one: the flag hooks throw without it
  featureFlags: createFeatureFlags<FeatureFlagName>({
    endpoint: '/api/feature-flags',
  }),
}

export function App({ children }: { children: ReactNode }) {
  return <PikkuProvider pikku={pikku}>{children}</PikkuProvider>
}
// @snippet end ff-react-provider

// @snippet start ff-react-hook
export function CalendarLink() {
  // false until the map arrives, and for any flag it does not name
  const show = useFeatureFlag<FeatureFlagName>('calendar')
  return show ? <a href="/calendar">Delivery calendar</a> : null
}

export function MisspeltFlag() {
  // @ts-expect-error there is no flag called calender
  return useFeatureFlag<FeatureFlagName>('calender') ? <span /> : null
}
// @snippet end ff-react-hook

// @snippet start ff-react-refresh
export function useSignedIn() {
  const flags = usePikkuFeatureFlags<FeatureFlagName>()
  // the map depends on the session's scopes: read it again after sign-in
  return () => flags.refresh()
}
// @snippet end ff-react-refresh
