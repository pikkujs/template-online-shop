/**
 * Examples for the Better Auth, scopes and roles and addon security pages of the website.
 * Files named *.example.ts are type-checked but ignored by `pikku all`.
 */
import { betterAuth } from 'better-auth'
import {
  betterAuthSession,
  betterAuthStatelessSession,
} from '@pikku/better-auth'
import { wireAddon } from '#pikku/addon'
import { pikkuBetterAuth } from '#pikku/auth'
import { pikkuFunc } from '#pikku/function'
import { addHTTPMiddleware } from '#pikku/middleware'
import { defineScope } from '#pikku/scopes'

// @snippet start sec-social-provider
export const authWithGithub = pikkuBetterAuth(
  async ({ kysely, secrets }) => {
    const github = await secrets.getSecret('GITHUB_OAUTH')
    return betterAuth({
      secret: (await secrets.getSecret('BETTER_AUTH_SECRET')).reveal(),
      database: { db: kysely, type: 'sqlite' },
      socialProviders: { github: github!.reveal() },
    })
  }
)
// @snippet end sec-social-provider

export const registerApiKeys = () => {
  // @snippet start sec-api-keys
  addHTTPMiddleware('*', [
    betterAuthSession({
      apiKey: {
        header: 'x-api-key',
        // scopes set here are final: the key gets these, not its owner's
        mapKey: async (key) => ({
          userId: key.userId,
          role: 'support',
          scopes: ['orders:read'],
        }),
      },
    }),
  ])
  // @snippet end sec-api-keys
}

export const registerScopeCache = () => {
  // @snippet start sec-scopes-ttl
  addHTTPMiddleware('*', [
    betterAuthStatelessSession({ scopesTtlSeconds: 60 }),
  ])
  // @snippet end sec-scopes-ttl
}

// @snippet start sec-live-scope
defineScope({
  payouts: {
    description: 'Send money out',
    // read from the store on every call, never from a cached session
    live: true,
    scopes: { approve: { description: 'Approve a payout' } },
  },
})
// @snippet end sec-live-scope

// @snippet start sec-grant-role
export const makeSupport = pikkuFunc<{ userId: string }, void>({
  scopes: ['orders'],
  func: async ({ scopeService }, { userId }, { session }) => {
    // the last argument records who granted it
    await scopeService?.addUserToRole(userId, 'support', session.userId)
  },
})
// @snippet end sec-grant-role

// @snippet start sec-grant-scope
export const allowRefunds = pikkuFunc<{ userId: string }, void>({
  scopes: ['orders'],
  func: async ({ scopeService }, { userId }, { session }) => {
    await scopeService?.addScopeToUser(userId, 'orders:refund', session.userId)
  },
})
// @snippet end sec-grant-scope

// @snippet start sec-create-role
export const createWarehouseRole = pikkuFunc<void, void>({
  scopes: ['orders'],
  func: async ({ scopeService }) => {
    await scopeService?.createRole({
      name: 'warehouse',
      scopes: ['orders:read'],
    })
  },
})
// @snippet end sec-create-role

export const wireAddonVariables = () => {
  // @snippet start sec-addon-variables
  wireAddon({
    name: 'reports',
    package: '@acme/addon-reports',
    // the addon reads REPORTS_REGION; here that value is SHOP_REGION
    variableOverrides: { REPORTS_REGION: 'SHOP_REGION' },
  })
  // @snippet end sec-addon-variables
}
