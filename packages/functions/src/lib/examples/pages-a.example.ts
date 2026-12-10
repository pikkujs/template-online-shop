import { z } from 'zod'
import { createOpenAICompatible } from '@ai-sdk/openai-compatible'
import { pikkuFunc, pikkuSessionlessFunc } from '#pikku/function'
import {
  addHTTPMiddleware,
  authBearer,
  authCookie,
  cors,
  pikkuMiddleware,
  requireOrigin,
} from '#pikku/middleware'
import { wireAddon, wireRemoteAddon } from '#pikku/addon'
import { defineSecret } from '#pikku/secrets'
import { pikkuConfig } from '#pikku/setup'
import { hasScopes } from '#pikku/scopes'
import { SCOPES } from '#pikku/scopes/pikku-scopes.gen.js'
import { SYSTEM_ROLES } from '#pikku/scopes/pikku-roles.gen.js'
import { TypedSecretService } from '#pikku/secrets/pikku-secrets.gen.js'
import { TypedVariablesService } from '#pikku/variables/pikku-variables.gen.js'
import { defineCredential } from '@pikku/core/credential'
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import {
  InMemoryRateLimitService,
  JsonConsoleLogger,
  LocalCredentialService,
  LocalEmailService,
  LocalSecretService,
  LocalVariablesService,
  QueueWebhookService,
  assertSecretAllowedForHost,
} from '@pikku/core/services'
import type {
  AuditEvent,
  AuditService,
  EmailService,
  Logger,
  MetaService,
  SecretService,
  SendEmailInput,
  SendEmailResult,
  VariablesService,
} from '@pikku/core/services'
import type { Safe } from '@pikku/core/classification'
import { InMemoryQueueService } from '@pikku/core/services/in-memory-queue'
import { InMemoryWorkflowService } from '@pikku/core/services/in-memory-workflow'
import { LocalContent } from '@pikku/core/services/local-content'
import { OtlpHttpExporter, OtlpTracer } from '@pikku/core/otlp'
import { MissingServiceError, UnauthorizedError } from '@pikku/core/errors'
import { AWSSecrets, SQSQueueService } from '@pikku/aws-services'
import { JoseJWTService } from '@pikku/jose'
import { CFWorkerSchemaService } from '@pikku/schema-cfworker'
import { InMemorySchedulerService } from '@pikku/schedule'
import { VercelAgentRunner } from '@pikku/ai-vercel'
import {
  KyselyAgentStorageService,
  KyselyAuditService,
  KyselyDeploymentService,
  KyselyRateLimitService,
  KyselyScopeService,
  KyselySecretService,
  KyselySessionStore,
} from '@pikku/kysely'
import type { KyselyPikkuDB } from '@pikku/kysely'
import type { Kysely } from 'kysely'
import type { Config } from '../../application-types.d.js'

// Examples for the website's /core pages: auth and permissions, built-in
// services, secrets and variables, and addons. This file is type-checked but
// never inspected or run; every wiring call sits inside a function so nothing
// registers at import time.

// ---------------------------------------------------------------------------
// Auth and permissions
// ---------------------------------------------------------------------------

export const registerSignIn = () => {
  // @snippet start pa-sign-in
  // a bearer token or a cookie, whichever the request carries
  addHTTPMiddleware('*', [
    authBearer({}),
    authCookie({
      name: 'session',
      expiresIn: { value: 30, unit: 'day' },
      options: { httpOnly: true, secure: true, sameSite: 'lax', path: '/' },
    }),
  ])
  // @snippet end pa-sign-in
}

// @snippet start pa-readonly-session
export const viewAsCustomer = pikkuFunc<{ userId: string }, void>({
  scopes: ['orders:refund'],
  func: async (_services, { userId }, { setSession }) => {
    // this session may only call functions declared readonly
    await setSession?.({ userId, role: 'support', readonly: true })
  },
})
// @snippet end pa-readonly-session

// @snippet start pa-sessionless-auth
export const myOrders = pikkuSessionlessFunc({
  auth: true, // a sessionless function that still asks for a session
  func: async ({ kysely }, _data, { session }) =>
    kysely
      .selectFrom('order')
      .selectAll()
      .where('userId', '=', session!.userId)
      .execute(),
})
// @snippet end pa-sessionless-auth

export const registerBrowserOrigins = () => {
  // @snippet start pa-cors
  addHTTPMiddleware('*', [
    cors({ origin: ['https://shop.example.com'], credentials: true }),
    requireOrigin({ origins: ['https://shop.example.com'] }),
  ])
  // @snippet end pa-cors
}

// @snippet start pa-session-store
export const buildSessionStore = async (db: Kysely<KyselyPikkuDB>) => {
  const sessionStore = new KyselySessionStore(db)
  await sessionStore.init()
  return { sessionStore }
}
// @snippet end pa-session-store

// @snippet start pa-scope-service
// in your services factory
export const buildScopeService = async (db: Kysely<KyselyPikkuDB>) => {
  const scopeService = new KyselyScopeService(db)
  await scopeService.init()
  await scopeService.syncScopes(SCOPES)
  await scopeService.syncSystemRoles(SYSTEM_ROLES)
  return { scopeService }
}

// where the session is built
export const startSession = pikkuSessionlessFunc<{ userId: string }, void>({
  func: async ({ scopeService }, { userId }, { setSession }) => {
    const scopes = await scopeService?.resolveScopes(userId)
    await setSession?.({ userId, role: 'customer', scopes })
  },
})
// @snippet end pa-scope-service

// @snippet start pa-has-scopes
export const orderActions = pikkuFunc<void, { canRefund: boolean }>({
  func: async (_services, _data, { session }) => ({
    canRefund: hasScopes(['orders:refund'], session.scopes),
  }),
})
// @snippet end pa-has-scopes

export const wireGatedStripe = () => {
  // @snippet start pa-addon-auth-scopes
  wireAddon({
    name: 'stripe',
    package: '@pikku/addon-stripe',
    auth: true, // every function in the addon needs a session
    scopes: ['payments:charge'], // and this scope
  })
  // @snippet end pa-addon-auth-scopes
}

// ---------------------------------------------------------------------------
// Built-in services: one region per key
// ---------------------------------------------------------------------------

// @snippet start pa-key-config
export const createShopConfig = pikkuConfig(async () => ({
  port: 4011,
  hostname: '0.0.0.0',
}))
// @snippet end pa-key-config

// These are Pikku's own services, so a host supplies them from its platform
// services module; the app's `pikkuServices` factory only adds its own.
export const createBuiltInPlatformServices = pikkuPlatformServices<
  Record<string, any>
>(async (_env, services) => {
  const db = services.kysely as Kysely<KyselyPikkuDB>
  // @snippet start pa-key-logger
  const logger = new JsonConsoleLogger()
  // @snippet end pa-key-logger

  // @snippet start pa-key-variables
  const variables = new TypedVariablesService(new LocalVariablesService())
  // @snippet end pa-key-variables

  // @snippet start pa-key-secrets
  const secrets = new TypedSecretService(
    process.env.NODE_ENV === 'production'
      ? new AWSSecrets({ awsRegion: 'eu-west-2' }) // @pikku/aws-services
      : new LocalSecretService(variables)
  )
  // @snippet end pa-key-secrets

  // @snippet start pa-key-schema
  const schema = new CFWorkerSchemaService(logger) // @pikku/schema-cfworker
  // @snippet end pa-key-schema

  // @snippet start pa-key-jwt
  // @pikku/jose
  const jwt = new JoseJWTService(async () => {
    const key = await secrets.getSecret('BETTER_AUTH_SECRET')
    return [{ id: 'v1', value: key.reveal() }]
  }, logger)
  // @snippet end pa-key-jwt

  // @snippet start pa-key-session-store
  const sessionStore = new KyselySessionStore(db) // @pikku/kysely
  await sessionStore.init()
  // @snippet end pa-key-session-store

  // @snippet start pa-key-rate-limit
  // one process: in memory. Several: share the count through the database
  const rateLimitService =
    process.env.NODE_ENV === 'production'
      ? new KyselyRateLimitService(db)
      : new InMemoryRateLimitService()
  // @snippet end pa-key-rate-limit

  // @snippet start pa-key-queue
  const queueService =
    process.env.NODE_ENV === 'production'
      ? new SQSQueueService({
          region: 'eu-west-2',
          queueUrlPrefix: (await variables.get<string>('SQS_QUEUE_PREFIX'))!,
        })
      : new InMemoryQueueService()
  // @snippet end pa-key-queue

  // @snippet start pa-key-scheduler
  const schedulerService = new InMemorySchedulerService() // @pikku/schedule
  // @snippet end pa-key-scheduler

  // @snippet start pa-key-workflow
  const workflowService = new InMemoryWorkflowService()
  // @snippet end pa-key-workflow

  // @snippet start pa-key-content
  // local disk; S3Content from @pikku/aws-services takes the same key
  const content = new LocalContent(
    {
      localFileUploadPath: './uploads',
      uploadUrlPrefix: '/upload',
      assetUrlPrefix: '/content',
    },
    logger,
    jwt
  )
  // @snippet end pa-key-content

  // @snippet start pa-key-email
  const emailService = new LocalEmailService() // logs, sends nothing
  // @snippet end pa-key-email

  // @snippet start pa-key-credentials
  const credentialService = new LocalCredentialService() // in memory
  // @snippet end pa-key-credentials

  // @snippet start pa-key-webhooks
  const webhookService = new QueueWebhookService(queueService)
  // @snippet end pa-key-webhooks

  // @snippet start pa-key-agent-runner
  const provider = createOpenAICompatible({
    name: 'openai',
    baseURL: 'https://api.openai.com/v1',
    apiKey: (await secrets.getSecret<string>('OPENAI_API_KEY')).reveal(),
  })
  const agentRunner = new VercelAgentRunner({
    openai: (model: string) => provider.chatModel(model),
  })
  // @snippet end pa-key-agent-runner

  // @snippet start pa-key-agent-storage
  const agentStorage = new KyselyAgentStorageService(db)
  await agentStorage.init()
  // @snippet end pa-key-agent-storage

  // @snippet start pa-key-audit
  const audit = new KyselyAuditService(db)
  await audit.init()
  // @snippet end pa-key-audit

  // @snippet start pa-key-deployment
  const deploymentService = new KyselyDeploymentService({}, db)
  await deploymentService.init()
  // @snippet end pa-key-deployment

  // @snippet start pa-key-tracer
  const tracer = new OtlpTracer(
    new OtlpHttpExporter({
      endpoint: 'http://127.0.0.1:4318',
      resource: { serviceName: 'shop' },
    })
  )
  // @snippet end pa-key-tracer

  return {
    logger,
    variables,
    secrets,
    schema,
    jwt,
    sessionStore,
    rateLimitService,
    queueService,
    schedulerService,
    workflowService,
    content,
    emailService,
    credentialService,
    webhookService,
    agentRunner,
    agentStorage,
    audit,
    deploymentService,
    tracer,
  }
})

// @snippet start pa-email-provider
class ProviderEmailService implements EmailService {
  constructor(private apiKey: string) {}

  async send<T extends SendEmailInput>(
    input: Safe<T>
  ): Promise<SendEmailResult> {
    const response = await fetch('https://mail.example.com/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${this.apiKey}` },
      body: JSON.stringify(input),
    })
    if (!response.ok) throw new Error('The email was not accepted')
    return {}
  }
}

// in your services factory, under the same key
export const buildEmailService = async (secrets: SecretService) => {
  const apiKey = await secrets.getSecret<string>('MAIL_API_KEY')
  return { emailService: new ProviderEmailService(apiKey.reveal()) }
}
// @snippet end pa-email-provider

// @snippet start pa-own-audit
class LoggedAudit implements AuditService {
  constructor(private logger: Logger) {}

  async audit(event: AuditEvent) {
    this.logger.info({ audit: event.type })
  }
}

// returned under the key Pikku looks up
export const buildAudit = (logger: Logger) => ({
  audit: new LoggedAudit(logger),
})
// @snippet end pa-own-audit

// @snippet start pa-leave-out
export const queueReceipt = pikkuSessionlessFunc<{ orderId: string }, void>({
  func: async ({ queueService }, { orderId }) => {
    if (!queueService) {
      throw new MissingServiceError('A queueService is required')
    }
    await queueService.add('send-receipt', { orderId })
  },
})
// @snippet end pa-leave-out

// ---------------------------------------------------------------------------
// Secrets and variables
// ---------------------------------------------------------------------------

// @snippet start pa-secret-typed
export const readStripeKey = async (secrets: TypedSecretService) => {
  // typed by the schema of the defineSecret that declared STRIPE_SECRET_KEY
  const stripeKey = await secrets.getSecret('STRIPE_SECRET_KEY')
  return stripeKey
}
// @snippet end pa-secret-typed

// @snippet start pa-secret-store
export const createSecretPlatformServices = pikkuPlatformServices<
  Record<string, any>
>(async (_env, services) => {
  const db = services.kysely as Kysely<KyselyPikkuDB>
  const variables = services.variables as VariablesService
  // while you build: your environment
  const local = new LocalSecretService(variables)

  // in production: AWS Secrets Manager
  const aws = new AWSSecrets({ awsRegion: 'eu-west-2' })

  // or encrypted in your own database
  const database = new KyselySecretService(db, {
    key: (await variables.get<string>('SECRETS_ENCRYPTION_KEY'))!,
  })
  await database.init()

  return {
    secrets: new TypedSecretService(
      process.env.NODE_ENV === 'production' ? aws : local
    ),
  }
})
// @snippet end pa-secret-store

// @snippet start pa-secret-wrapped
export const useStripeKey = async (
  secrets: TypedSecretService,
  logger: Logger
) => {
  const stripeKey = await secrets.getSecret('STRIPE_SECRET_KEY')

  logger.info(JSON.stringify({ stripeKey })) // {"stripeKey":"[secret]"}

  // `Bearer ${stripeKey}` would throw. Unwrapping is explicit:
  return { Authorization: `Bearer ${stripeKey.reveal()}` }
}
// @snippet end pa-secret-wrapped

// @snippet start pa-secret-middleware
// secrets is there in middleware and in factories, not in functions
export const checkPartnerToken = pikkuMiddleware(
  async ({ secrets }, { http }, next) => {
    const expected = await secrets.getSecret<string>('PARTNER_TOKEN')
    if (http?.request?.header('x-partner-token') !== expected.reveal()) {
      throw new UnauthorizedError('Unknown partner')
    }
    await next()
  }
)
// @snippet end pa-secret-middleware

// @snippet start pa-secret-cache
export const rotateStripeKey = async (
  secrets: TypedSecretService,
  next: string
) => {
  await secrets.getSecret('STRIPE_SECRET_KEY') // read from the store
  await secrets.getSecret('STRIPE_SECRET_KEY') // answered from the cache

  // writing through this wrapper clears the cached value
  await secrets.setSecret('STRIPE_SECRET_KEY', next)
}
// @snippet end pa-secret-cache

export const declareWebhookSecret = () => {
  // @snippet start pa-secret-optional
  defineSecret({
    name: 'slackWebhookUrl',
    displayName: 'Slack webhook URL',
    description: 'Where to post low-stock alerts',
    docsUrl: 'https://api.slack.com/messaging/webhooks',
    secretId: 'SLACK_WEBHOOK_URL',
    schema: z.string(),
    optional: true, // missing reads as undefined
  })
  // @snippet end pa-secret-optional
}

export const declareHostBoundSecret = () => {
  // @snippet start pa-secret-hosts
  defineSecret({
    name: 'stripeApiKey',
    displayName: 'Stripe API key',
    secretId: 'STRIPE_API_KEY',
    schema: z.string(),
    allowedHosts: ['api.stripe.com'],
  })
  // @snippet end pa-secret-hosts
}

// @snippet start pa-secret-host-check
// refuse a secret that lists no hosts at all
export const strictConfig = pikkuConfig(async () => ({
  port: 4011,
  hostname: '0.0.0.0',
  secrets: { requireAllowedHosts: true },
}))

// the same check, before your own code sends it somewhere
export const checkHost = async (metaService: MetaService, url: string) => {
  assertSecretAllowedForHost(
    'STRIPE_API_KEY',
    url,
    await metaService.getSecretsMeta(),
    true
  )
}
// @snippet end pa-secret-host-check

export const declareCredentialTypes = () => {
  // @snippet start pa-credential-types
  // one value for the whole deployment
  defineCredential({
    name: 'warehouse-api',
    displayName: 'Warehouse API',
    type: 'singleton',
    schema: z.object({ apiKey: z.string() }),
  })

  // one per user, stored against their account
  defineCredential({
    name: 'carrier-account',
    displayName: 'Carrier account',
    type: 'wire',
    schema: z.object({ apiKey: z.string() }),
  })
  // @snippet end pa-credential-types
}

// ---------------------------------------------------------------------------
// Addons
// ---------------------------------------------------------------------------

export const wireAddonSecretOverride = () => {
  // @snippet start pa-addon-overrides
  wireAddon({
    name: 'stripe',
    package: '@pikku/addon-stripe',
    // the addon reads STRIPE_SECRET_KEY; here that value is SHOP_STRIPE_KEY
    secretOverrides: { STRIPE_SECRET_KEY: 'SHOP_STRIPE_KEY' },
  })
  // @snippet end pa-addon-overrides
}

export const wireAddonOwnEndpoint = () => {
  // @snippet start pa-addon-mcp
  wireAddon({
    name: 'stripe',
    package: '@pikku/addon-stripe',
    mcp: ['customerGet', 'invoiceList'],
    mcpEndpoint: true, // served at /mcp/stripe
  })
  // @snippet end pa-addon-mcp
}

export const wireTaggedAddon = () => {
  // @snippet start pa-addon-tags
  wireAddon({
    name: 'stripe',
    package: '@pikku/addon-stripe',
    tags: ['payments'], // addTagMiddleware('payments', ...) now covers it
  })
  // @snippet end pa-addon-tags
}

export const wireAddonGrants = () => {
  // @snippet start pa-addon-grants
  wireAddon({
    name: 'reports',
    package: '@acme/addon-reports',
    secretGrants: ['STRIPE_SECRET_KEY'],
    credentialGrants: ['shipping-provider'],
  })
  // @snippet end pa-addon-grants
}

export const wireAddonGlobals = () => {
  // @snippet start pa-addon-globals
  wireAddon({
    name: 'admin',
    package: '@pikku/addon-admin',
    globalSecrets: 'the admin screen sets any secret in this deployment',
    globalCredentials: 'support resets any user’s connections',
  })
  // @snippet end pa-addon-globals
}

export const wireAddonFiles = () => {
  // @snippet start pa-addon-content
  wireAddon({
    name: 'invoicing',
    package: '@acme/addon-invoicing',
    contentBucket: 'invoices', // its own folder
    contentGrants: { 'shop/': 'read' }, // and this one, read-only
  })
  // @snippet end pa-addon-content
}

export const wireRemoteCrm = () => {
  // @snippet start pa-addon-remote
  defineSecret({
    name: 'CRM_API_KEY',
    displayName: 'CRM API key',
    secretId: 'CRM_API_KEY',
    schema: z.string(),
  })

  wireRemoteAddon({
    name: 'crm',
    package: '@acme/addon-crm@^1.0.0',
    serverUrl: 'https://crm.example.com',
    auth: { secretId: 'CRM_API_KEY' },
  })
  // @snippet end pa-addon-remote
}
