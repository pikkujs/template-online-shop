/**
 * Short, real examples for the MCP, agent and workflow feature pages on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { z } from 'zod'
import { PikkuBunServer } from '@pikku/bun-server'
import type { Logger } from '@pikku/core/services'
import { pikkuFunc } from '#pikku/function'
import { pikkuAgent } from '#pikku/agent'
import { pikkuMiddleware } from '#pikku/middleware'
import { pikkuConfig } from '#pikku/setup'
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import { pikkuWorkflowFunc, pikkuWorkflowGraph } from '#pikku/workflow/pikku-workflow-types.gen.js'
import { SQLiteKyselyWorkflowService } from '@pikku/kysely-sqlite'
import { KyselyLeaseService } from '@pikku/kysely'
import { getItem } from '../../functions/items/get-item.function.js'
import { listItems } from '../../functions/items/list-items.function.js'
import { refundWorkflow } from '../../wirings/checkout.workflow.js'
import { isAuthenticated, isOrderOwner } from '../../wirings/shop.security.js'

// ---------------------------------------------------------------- MCP

// @snippet start ft-mcp-checks
export const orderStatusTool = pikkuFunc({
  description: 'Where one of your orders is',
  mcp: true,
  scopes: ['orders:read'],
  permissions: { owner: isOrderOwner },
  input: z.object({ orderId: z.string() }),
  func: async ({ kysely }, { orderId }) =>
    kysely
      .selectFrom('order')
      .select(['orderId', 'status'])
      .where('orderId', '=', orderId)
      .executeTakeFirstOrThrow(),
})
// @snippet end ft-mcp-checks

export async function serveMcp(logger: Logger, mcpJson: { tools: unknown[] }) {
  // @snippet start ft-mcp-server
  const server = new PikkuBunServer({ port: 4003 }, logger, {
    mcpJson,
    mcpPath: '/mcp',
    mcpAuth: {
      // named in the OAuth discovery document
      authorizationServers: ['https://auth.shop.example.com'],
    },
  })
  await server.init()
  await server.start()
  // @snippet end ft-mcp-server
}

// ---------------------------------------------------------------- Agent

export const agentTiming = pikkuMiddleware(async ({ logger }, _wire, next) => {
  const start = Date.now()
  await next()
  logger.info({ event: 'agent_run', ms: Date.now() - start })
})

export const supportNotes = z.object({ preferredSize: z.string().optional() })

export const supportReply = z.object({
  reply: z.string(),
  needsHuman: z.boolean(),
})

// @snippet start ft-agent-settings
export const supportAgent = pikkuAgent({
  name: 'support-agent',
  description: 'Answers questions about orders and items',
  goal: 'Help the shopper, and say when a person is needed.',
  model: 'openai/gpt-4o-mini',
  temperature: 0.2,
  maxSteps: 6,
  toolChoice: 'auto',
  tools: [listItems, getItem],
  output: supportReply,
  memory: { workingMemory: supportNotes },
  sessionScope: 'user',
  auth: true,
  scopes: ['orders:read'],
  permissions: { signedIn: isAuthenticated },
  expose: true,
  approvalTtlMs: 30 * 60 * 1000,
  middleware: [agentTiming],
  tags: ['support'],
})
// @snippet end ft-agent-settings

// @snippet start ft-agent-modes
export const refundHelper = pikkuAgent({
  name: 'refund-helper',
  description: 'Handles refunds end to end',
  goal: 'Check an order and refund it when it is eligible.',
  model: 'openai/gpt-4o-mini',
  agents: [supportAgent],
  // supervise: this agent answers, not the one it hands work to
  agentMode: 'supervise',
  workflows: [refundWorkflow],
})
// @snippet end ft-agent-modes

// ---------------------------------------------------------------- Workflow

// @snippet start ft-wf-approval
export const refundWithApproval = pikkuWorkflowFunc<
  { orderId: string },
  { refunded: boolean }
>({
  func: async (_services, { orderId }, { workflow }) => {
    const answer = await workflow.approval('manager-signs-off', {
      schema: z.object({ approved: z.boolean() }),
      approvers: 'not-initiator',
      approverScope: 'orders:refund',
      expiry: '3d',
    })

    if (answer.status === 'expired' || !answer.data.approved) {
      return { refunded: false }
    }
    await workflow.do('Issue refund', 'issueRefund', { orderId })
    return { refunded: true }
  },
})
// @snippet end ft-wf-approval

// @snippet start ft-wf-settings
export const exportOrder = pikkuWorkflowFunc({
  title: 'Export an order',
  description: 'Write one order to the warehouse system',
  tags: ['orders'],
  auth: true,
  scopes: ['orders:read'],
  permissions: { owner: isOrderOwner },
  input: z.object({ orderId: z.string() }),
  output: z.object({ exported: z.boolean() }),
  func: async (_services, { orderId }, { workflow }) => {
    await workflow.do(
      'Send to warehouse',
      'getOrder',
      { orderId },
      { retries: 3, retryDelay: '5s' }
    )
    return { exported: true }
  },
})
// @snippet end ft-wf-settings

export const refundSteps = pikkuWorkflowFunc<{ orderId: string }, void>({
  func: async (_services, data, { workflow }) => {
    // @snippet start ft-wf-compensate-off
    await workflow.do('Issue refund', 'issueRefund', data, {
      // leave this call out of an unwind
      compensate: false,
    })
    // a failed run unwinds no further than this
    await workflow.milestone('refunded')
    // @snippet end ft-wf-compensate-off
  },
})

// @snippet start ft-wf-foreach
export const lowStockGraph = pikkuWorkflowGraph({
  nodes: { list: 'listItems', check: 'getItem' },
  config: {
    list: { next: 'check' },
    check: {
      // once for each element of the list node's items
      forEach: (ref) => ref('list', 'items'),
      mode: 'sequential',
      input: (_ref, _template, $item) => ({ itemId: $item('itemId') }),
    },
  },
})
// @snippet end ft-wf-foreach

// @snippet start ft-wf-recovery
export const createWorkflowConfig = pikkuConfig(async () => ({
  port: 4003,
  hostname: '0.0.0.0',
  workflow: {
    // how pikku dev and pikku serve sweep up after a dead process
    recovery: { intervalMs: 30_000, stalledAfterMs: 30_000 },
  },
}))
// @snippet end ft-wf-recovery

// The workflow store is one of Pikku's services, so the host's platform services
// module supplies it; the app's `pikkuServices` factory never builds it.
export const workflowServices = pikkuPlatformServices<Record<string, any>>(async (_env, existing) => {
  const { kysely } = existing
  // @snippet start ft-wf-store
  const leaseService = new KyselyLeaseService(kysely as never)
  await leaseService.init()

  const workflowService = new SQLiteKyselyWorkflowService(kysely as never, {
    leaseService,
    // per-workflow is the default
    queueStrategy: 'shared-groups',
    queueConcurrency: 20,
  })
  await workflowService.init()
  // @snippet end ft-wf-store
  return { leaseService, workflowService }
})
