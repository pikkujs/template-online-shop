import { pikkuFunc } from '#pikku/function'
import { wireAddon, wireRemoteAddon } from '#pikku/addon'

// Examples for the website's addon pages. `*.example.ts` is ignored by `pikku all`, so this file is
// type-checked but never inspected or run; every wiring call sits inside a function so nothing
// registers at import time.

export const wireStripeTwice = () => {
  // @snippet start ad-two-instances
  // one package, two instances, each reading its own key
  wireAddon({
    name: 'stripeUk',
    package: '@pikku/addon-stripe',
    secretOverrides: { STRIPE_SECRET_KEY: 'STRIPE_UK_SECRET_KEY' },
  })
  wireAddon({
    name: 'stripeUs',
    package: '@pikku/addon-stripe',
    secretOverrides: { STRIPE_SECRET_KEY: 'STRIPE_US_SECRET_KEY' },
  })
  // @snippet end ad-two-instances
}

export const wireCarrierPerUser = () => {
  // @snippet start ad-credential-mode
  wireAddon({
    name: 'carrier',
    package: '@acme/addon-carrier',
    // each shopper connects their own carrier account
    credentialOverrides: { 'carrier-account': { mode: 'wire' } },
  })
  // @snippet end ad-credential-mode
}

export const wireInvoicingUses = () => {
  // @snippet start ad-uses
  wireAddon({ name: 'payments', package: '@pikku/addon-stripe' })

  wireAddon({
    name: 'invoicing',
    package: '@acme/addon-invoicing',
    // invoicing calls stripe:<function>; here that reaches `payments`
    uses: { stripe: 'payments' },
  })
  // @snippet end ad-uses
}

// @snippet start ad-author-function
// In the addon's own package, an ordinary Pikku function
export const invoiceForOrder = pikkuFunc<
  { orderId: string },
  { invoiceId: string; totalCents: number }
>({
  expose: true, // an app may put it on /rpc, if its wiring says so
  mcp: true, // and may offer it to AI clients as a tool
  func: async ({ kysely }, { orderId }) => {
    const order = await kysely
      .selectFrom('order')
      .select(['orderId', 'totalCents'])
      .where('orderId', '=', orderId)
      .executeTakeFirstOrThrow()
    return { invoiceId: `inv_${order.orderId}`, totalCents: order.totalCents }
  },
})
// @snippet end ad-author-function

// @snippet start ad-remote-contract
// On the CRM's own server: `remote: true` puts the function in the contract
// that wireRemoteAddon callers get a typed client for
export const contactGet = pikkuFunc<{ email: string }, { name: string } | null>({
  expose: true,
  remote: true,
  readonly: true,
  func: async ({ kysely }, { email }) => {
    const user = await kysely
      .selectFrom('user')
      .select(['name'])
      .where('email', '=', email)
      .executeTakeFirst()
    return user ?? null
  },
})
// @snippet end ad-remote-contract

export const wireRemoteCrmLimits = () => {
  // @snippet start ad-remote-limits
  wireRemoteAddon({
    name: 'crm',
    package: '@acme/addon-crm@^1.0.0',
    serverUrl: 'https://crm.example.com',
    auth: { secretId: 'CRM_API_KEY' },
    expose: ['contactGet'], // forwarded from this app's /rpc; unset forwards none
    timeoutMs: 10_000, // aborted after 10 seconds; the default is 30
  })
  // @snippet end ad-remote-limits
}

export const wireRemoteCrmPerUser = () => {
  // @snippet start ad-remote-per-user
  wireRemoteAddon({
    name: 'crm',
    package: '@acme/addon-crm@^1.0.0',
    serverUrl: 'https://crm.example.com',
    // the signed-in user's own CRM token, not one shared key
    auth: { credentialId: 'crmOAuth' },
  })
  // @snippet end ad-remote-per-user
}
