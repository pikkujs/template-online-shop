/**
 * Feature flags for the Feature flags page on pikku.dev, all on the shop's `calendar` flag.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { z } from 'zod'
import { MissingServiceError } from '@pikku/core/errors'
import {
  assertFeatureAvailable,
  CachedFlagSource,
  resolveFlag,
  type FlagConfigSnapshot,
} from '@pikku/core/flag'
import type { FeatureFlagSource, FeatureFlagStore } from '@pikku/core/services'
import { pikkuFunc, pikkuSessionlessFunc } from '#pikku/function'
import { pikkuServices } from '#pikku/setup'
import {
  declaredFeatureFlags,
  featureFlagsMeta,
} from '#pikku/scopes/pikku-flags-manifest.gen.js'

// @snippet start ff-gate
export const listDeliverySlots = pikkuFunc({
  description: 'Delivery slots on the shared calendar.',
  scopes: ['orders:read'],
  // a 503 while the calendar flag is off for this caller
  featureFlag: 'calendar',
  func: async ({ kysely }) =>
    kysely.selectFrom('order').select(['orderId', 'createdAt']).execute(),
})
// @snippet end ff-gate

// @snippet start ff-background
export const sendCalendarReminders = pikkuSessionlessFunc({
  description: 'The nightly reminder email for tomorrow’s deliveries.',
  // no session here: only the switch and the overrides can stop it
  featureFlag: 'calendar',
  func: async ({ logger }) => {
    logger.info({ event: 'calendar_reminders' })
  },
})
// @snippet end ff-background

// @snippet start ff-assert
export const exportCalendar = pikkuSessionlessFunc({
  input: z.object({ organizationId: z.string() }),
  func: async ({ featureFlags, logger }, { organizationId }, { session }) => {
    // the runner's check, for the organization named in the input
    await assertFeatureAvailable('calendar', featureFlags, session, {
      organizationId,
    })
    logger.info({ event: 'calendar_export', organizationId })
  },
})
// @snippet end ff-assert

// @snippet start ff-resolve
export const calendarState = pikkuFunc({
  func: async ({ featureFlags }, _input, { session }) => {
    const snapshot = (await featureFlags?.snapshot()) ?? {}
    // available: switched on for this caller
    // capable: the session holds one of the flag's anyOf scopes
    return resolveFlag(
      'calendar',
      featureFlagsMeta.calendar.anyOf,
      session,
      snapshot,
    )
  },
})
// @snippet end ff-resolve

const flagStore = (featureFlags?: FeatureFlagSource): FeatureFlagStore => {
  if (!featureFlags || !('pruneFlags' in featureFlags)) {
    throw new MissingServiceError('Flags come from a provider, not a store')
  }
  return featureFlags as FeatureFlagStore
}

// @snippet start ff-operate
export const rollOutCalendar = pikkuFunc({
  scopes: ['orders'],
  input: z.object({ percent: z.number().int().min(0).max(100) }),
  func: async ({ featureFlags }, { percent }, { session }) => {
    const store = flagStore(featureFlags)
    await store.setEnabled('calendar', true, session.userId, 'Rolling out')
    // the same organizations stay in as the percentage grows
    await store.setRollout('calendar', percent, session.userId)
    // and the wholesale account has it now, whatever the percentage
    await store.setOverride(
      'calendar',
      { organizationId: 'org_wholesale' },
      true,
      session.userId,
    )
  },
})
// @snippet end ff-operate

// @snippet start ff-prune
export const pruneOldFlags = pikkuFunc({
  scopes: ['orders'],
  func: async ({ featureFlags, logger }) => {
    const store = flagStore(featureFlags)
    // flags still in the store with no declaration left in code
    logger.info({ stale: await store.findStaleFlags() })
    // removes them and their overrides, and returns their names
    return { pruned: await store.pruneFlags() }
  },
})
// @snippet end ff-prune

// @snippet start ff-source
export class RemoteFlagSource extends CachedFlagSource {
  constructor(private url: string) {
    // declared: the cold-start fallback, every declared flag on
    super({ ttlMs: 15_000, declared: declaredFeatureFlags })
  }

  protected async fetchSnapshot(): Promise<FlagConfigSnapshot> {
    const response = await fetch(this.url)
    // a throw keeps the last good snapshot in use
    if (!response.ok) throw new Error(`Flags answered ${response.status}`)
    const flags = (await response.json()) as Record<string, boolean>
    return Object.fromEntries(
      Object.entries(flags).map(([name, enabled]) => [
        name,
        { enabled, rolloutPercent: null, overrides: {} },
      ]),
    )
  }
}

export const remoteFlags = pikkuServices(async () => ({
  featureFlags: new RemoteFlagSource('https://flags.example.com/shop.json'),
}))
// @snippet end ff-source

// @snippet start ff-invalidate
export const flagsChanged = pikkuSessionlessFunc({
  auth: false,
  func: async ({ featureFlags }) => {
    // the next call reads the flags again instead of waiting out the TTL
    if (featureFlags instanceof CachedFlagSource) featureFlags.invalidate()
  },
})
// @snippet end ff-invalidate
