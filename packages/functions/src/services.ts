import { TemplateEmailService, createInvocationAudit } from '@pikku/core/services'
import { createAuditedKysely } from '@pikku/kysely'
import type { KyselyPikkuDB } from '@pikku/kysely'
import { pikkuServices, pikkuWireServices } from '#pikku/setup'
import { SCOPES } from '#pikku/scopes/pikku-scopes.gen.js'
import { SYSTEM_ROLES } from '#pikku/scopes/pikku-roles.gen.js'
import { TypedSecretService } from '#pikku/secrets/pikku-secrets.gen.js'
import { TypedVariablesService } from '#pikku/variables/pikku-variables.gen.js'
import type { Kysely } from 'kysely'
import * as emails from '@project/emails'
import type { DB } from '#pikku/db/schema.gen.js'

// @snippet start shopServices
export const createSingletonServices = pikkuServices(async (config, existingServices) => {
  // @snippet hide
  // Pikku's own services come from the host's platform services module
  // (servers/platform.ts when this app runs standalone). The app only wraps them
  // in its typed facades and adds its own services below.
  const { logger, schema } = existingServices
  if (!existingServices.variables || !existingServices.secrets || !logger || !schema) {
    throw new Error(
      'logger, variables, secrets and schema must come from the platform services'
    )
  }
  const variables = new TypedVariablesService(existingServices.variables)
  const secrets = new TypedSecretService(existingServices.secrets)
  // @snippet show
  // @snippet start em-wire
  // What a runtime injects is the transport: `pikku dev` passes one that only
  // logs. This service renders the template and hands the result to it.
  const emailService = new TemplateEmailService({
    emails,
    delegate: existingServices?.emailService,
  })
  // @snippet end em-wire
  // @snippet hide
  // The durable audit sink is the platform's: a deployed stage injects its
  // audit service, and with none, nothing is persisted.
  const audit = existingServices?.audit
  // @snippet show
  // kysely is injected by pikku dev (node:sqlite) or the CF Worker workflow (libsql).
  // The template never constructs its own dialect — dialects are a runtime
  // concern — so it must always be provided by the runtime.
  if (!existingServices?.kysely) {
    throw new Error('kysely service was not injected by the runtime (pikku dev)')
  }
  const kysely: Kysely<DB> = existingServices.kysely
  // @snippet hide

  // Per-user credential store (wire.getCredential) — needed by addons imported
  // with --auth per-user/delegated. A deployed stage injects it: credentials are
  // sealed to the stage, and only its secrets Worker holds the key. There is no
  // fallback because there is no key to fall back to — the template used to
  // build a `KyselyCredentialService` from a `CREDENTIALS_KEY` secret, which was
  // the stage's own KEK handed to every unit. Outside a stage the app runs fine
  // and credential-using addon calls fail with a clear error from the addon's
  // wire services; wire your own `credentialService` here if you need one.
  const credentialService = existingServices?.credentialService

  // Without a ScopeService no user can hold any scope, so every function that
  // requires one denies everybody — `defineScope`, `defineSystemRole` and the
  // role grants `pikku virtual user sync` writes all exist and none of them reach a
  // request. It resolves userId -> roles -> scopes out of the four pikku_* tables.
  //
  // Built as the concrete class rather than the `ScopeService` interface because
  // `init()` is the implementation's, not the contract's. It *requires* the four
  // tables rather than creating them, and throws pointing at `pikku db generate`
  // if they are missing. The cast is the app's own `DB` — which
  // includes the pikku_* tables — against the narrower shape the service
  // declares; the two differ only in kysely's internal builder generics.
  const scopeService = existingServices?.scopeService
  if (!scopeService) {
    throw new Error('scopeService must come from the platform services')
  }

  // The definitions in scopes.ts and roles.ts are declarations until something
  // writes them down. Nothing else does, and a role with no row cannot be
  // granted — `addUserToRole` fails the pikku_role_scopes foreign key, which is
  // how virtual user provisioning discovers it.
  await scopeService.syncScopes(SCOPES)
  await scopeService.syncSystemRoles(SYSTEM_ROLES)

  // Workflows are declared in this project, so a workflowService is not
  // optional — without one the CLI refuses to generate (PKU600) and a run has
  // nowhere to keep its state between steps. The platform supplies it, with the
  // lease service and the agent storage and run services that sit on the same
  // database; the app does not construct them.
  const { workflowService, agentStorage, agentRunService } = existingServices
  if (!workflowService || !agentStorage || !agentRunService) {
    throw new Error(
      'workflowService, agentStorage and agentRunService must come from the platform services'
    )
  }

  // @snippet show
  return {
    ...(existingServices ?? {}),
    config,
    // @snippet hide
    scopeService,
    workflowService,
    variables,
    secrets,
    schema,
    logger,
    // @snippet show
    emailService,
    kysely,
    // @snippet hide
    audit,
    // Constructed once here rather than read per call: the payment provider's
    // credentials belong to service construction, and functions cannot reach
    // `secrets` at all (every function-facing services type is bounded by
    // SecretlessServices).
    ...(credentialService ? { credentialService } : {}),
    agentStorage,
    agentRunService,
  // @snippet show
  }
})
// @snippet end shopServices

// @snippet start shopWireServices
export const createWireServices = pikkuWireServices(async (singletonServices, wire) => {
  if (!singletonServices.audit) {
    return {}
  }
  const auditLog = createInvocationAudit(singletonServices.audit, wire)
  // auditLog is ALWAYS injected, but `auditLog.write(...)` only PERSISTS when this
  // function set `audit: true` — createInvocationAudit gates on wire.audit, so
  // without it write() is a warn-only no-op (see @pikku/core audit-service.ts).
  // `auditLog.config` is set ONLY when audit: true is on, and when it is, ALSO wrap
  // kysely so every query is captured and the runner flushes the buffer on close.
  // Without audit: true, leave the plain kysely untouched — no per-query overhead.
  if (!auditLog.config) {
    return { auditLog }
  }
  return {
    auditLog,
    kysely: createAuditedKysely(singletonServices.kysely, { audit: auditLog }),
  }
})
// @snippet end shopWireServices
