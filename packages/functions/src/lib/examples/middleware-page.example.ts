/**
 * Middleware for the Middleware page on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { randomUUID } from 'node:crypto'
import { ConflictError } from '@pikku/core/errors'
import { pikkuAgentMiddleware, pikkuMiddleware } from '#pikku/middleware'
import { pikkuAgent } from '#pikku/agent'
import { addToBasket } from '../../functions/basket/add-to-basket.function.js'

// @snippet start mw-priority
export const requestId = pikkuMiddleware({
  name: 'requestId',
  description: 'Gives every response an id, refused calls included.',
  // outermost, whatever order it was registered in
  priority: 'highest',
  func: async (_services, { http }, next) => {
    http?.response?.header('X-Request-Id', randomUUID())
    await next()
  },
})
// @snippet end mw-priority

// @snippet start mw-to-conflict
export const uniqueToConflict = pikkuMiddleware(
  async ({ logger }, _wire, next) => {
    try {
      await next()
    } catch (error) {
      // SQLite and Postgres both name the broken constraint "unique"
      if (error instanceof Error && /unique/i.test(error.message)) {
        logger.warn({ event: 'duplicate', detail: error.message })
        throw new ConflictError('That already exists')
      }
      throw error
    }
  }
)
// @snippet end mw-to-conflict

// @snippet start mw-agent-tools
export const guardBasketTools = pikkuAgentMiddleware({
  // runs before a tool: may rewrite the arguments the model chose
  beforeToolCall: async (_services, { toolName, args }) => {
    if (toolName === 'addToBasket') {
      return { args: { ...args, quantity: Math.min(Number(args.quantity ?? 1), 5) } }
    }
  },
  // runs after it: may replace what the model is shown
  afterToolCall: async ({ logger }, { toolName, durationMs }) => {
    logger.info({ event: 'agent_tool', toolName, durationMs })
  },
  // a turn threw: log it; the error is not swallowed
  onError: async ({ logger }, { error, stepNumber }) => {
    logger.warn({ event: 'agent_turn_failed', stepNumber, message: error.message })
  },
})

export const cappedAssistant = pikkuAgent({
  name: 'capped-assistant',
  description: 'The shop assistant, with basket quantities capped.',
  goal: 'Help shoppers fill their basket.',
  model: 'openai/gpt-4o-mini',
  tools: [addToBasket],
  agentMiddleware: [guardBasketTools],
})
// @snippet end mw-agent-tools
