/**
 * Short examples for the Better Auth page of pikku.dev: sign-in with credentials the user
 * already has upstream, and acting as another user.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 * `authenticateAcmeUpstream` is what `pikku new addon --auth-config` generates for an addon.
 */
import { betterAuth } from 'better-auth'
import {
  betterAuthSession,
  pikkuDelegatedAuth,
  type DelegatedCredentials,
  type UpstreamIdentity,
} from '@pikku/better-auth'
import { addHTTPMiddleware } from '#pikku/middleware'
import { pikkuBetterAuth } from '#pikku/auth'

declare const authenticateAcmeUpstream: (
  credentials: DelegatedCredentials
) => Promise<UpstreamIdentity | null>

// @snippet start ba-delegated
export const acmeAuth = pikkuBetterAuth(
  async ({ kysely, secrets, credentialService, scopeService, logger }) =>
    betterAuth({
      secret: (await secrets.getSecret('BETTER_AUTH_SECRET')).reveal(),
      database: { db: kysely, type: 'sqlite' },
      plugins: [
        // POST /sign-in/delegated checks the credentials against the upstream API
        pikkuDelegatedAuth({
          authenticate: authenticateAcmeUpstream,
          // kept for this user, before the session is made
          storeCredential: async (userId, identity) => {
            await credentialService!.set('acme', identity.credential, userId)
          },
          defaultRole: 'member',
          scopeService,
          logger,
        }),
      ],
    })
)
// @snippet end ba-delegated

// @snippet start ba-impersonation
export const registerImpersonation = () => {
  addHTTPMiddleware('*', [
    betterAuthSession({
      // by default the caller needs the admin:impersonate scope
      impersonation: { header: 'x-act-as-user' },
    }),
  ])
}
// @snippet end ba-impersonation
