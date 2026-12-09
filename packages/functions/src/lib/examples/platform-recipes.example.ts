import { addGlobalRateLimiter } from '@pikku/core/middleware'
import { defineCollections } from '@pikku/core/collections'
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import {
  assertRateLimitArgs,
  LocalVariablesService,
  type RateLimitResult,
  type RateLimitService,
} from '@pikku/core/services'
import { wireRemoteAddon } from '#pikku/addon'
import { defineTables } from '@pikku/core/db'
import { hasScopes } from '#pikku/scopes'

// Display-only: `*.example.ts` is ignored by `pikku all`, so this file is type-checked but never run, and nothing
// below registers at import time.

// @snippet start platformServices
export const createPlatformServices = pikkuPlatformServices(
  (env, _services, { requiredServices }) =>
    requiredServices.includes('variables')
      ? { variables: new LocalVariablesService(env) }
      : {}
)
// @snippet end platformServices

// @snippet start tablesDeclaration
const tables = defineTables({
  article: {
    columns: {
      id: { type: 'key', primaryKey: true },
      title: { type: 'text', required: true },
      body: { type: 'text' },
      coverImage: { type: 'text' },
      updatedAt: { type: 'text', required: true },
    },
  },
})
// @snippet end tablesDeclaration

// @snippet start collectionsDeclaration
export const collections = defineCollections<typeof tables>()({
  article: {
    label: 'Articles',
    title: 'title',
    thumbnail: 'coverImage',
    list: { columns: ['title', 'updatedAt'], search: ['title'] },
    edit: {
      title: true,
      body: 'richtext',
      coverImage: {
        input: 'image',
        bucket: 'shop',
        accept: ['image/png', 'image/jpeg', 'image/webp'],
        maxBytes: 5_000_000,
      },
    },
    create: true,
  },
})
// @snippet end collectionsDeclaration

/** Registered by an app that sets a limit; the template itself runs without one. */
export const limitExternalCalls = () =>
  addGlobalRateLimiter({
    limit: 100,
    windowMs: 60_000,
    ipHeader: 'cf-connecting-ip',
  })

/** A store that keeps its counts in a map, to show what a `RateLimitService` has to check. */
export class MapRateLimitService implements RateLimitService {
  private windows = new Map<string, { count: number; resetAt: number }>()

  async hit(
    key: string,
    limit: number,
    windowMs: number
  ): Promise<RateLimitResult> {
    // @snippet start assertRateLimitArgs
    assertRateLimitArgs(limit, windowMs)
    // @snippet end assertRateLimitArgs
    const now = Date.now()
    const current = this.windows.get(key)
    const window =
      current && current.resetAt > now
        ? current
        : { count: 0, resetAt: now + windowMs }
    const allowed = window.count < limit
    if (allowed) window.count++
    this.windows.set(key, window)
    return {
      allowed,
      count: window.count,
      limit,
      resetAt: new Date(window.resetAt),
      retryAfterMs: window.resetAt - now,
    }
  }
}

export const showRefundButton = (scopes: readonly string[]) =>
  // @snippet start hasScopes
  hasScopes(['orders:refund'], scopes)
// @snippet end hasScopes

export const wireBillingAddon = () => {
  // @snippet start wireRemoteAddon
  wireRemoteAddon({
    name: 'billing',
    package: '@acme/addon-billing',
    serverUrl: 'https://billing.example.com',
    auth: { secretId: 'BILLING_TOKEN' },
    expose: ['createInvoice'],
  })
  // @snippet end wireRemoteAddon
}
