/**
 * The options every adapter takes, for the "Add to an existing app" page on pikku.dev.
 * The runnable servers are in packages/functions/servers.
 */
import pikkuFastifyPlugin from '@pikku/fastify-plugin'
import { pikkuExpressMiddleware } from '@pikku/express-middleware'
import type { Logger } from '@pikku/core/services'
import type { FastifyInstance } from 'fastify'

export function expressOptions(logger: Logger) {
  // @snippet start ea-options
  return pikkuExpressMiddleware({
    logger,
    logRoutes: true, // print every route once, at startup
    loadSchemas: true, // compile every schema now, not on the first call
    respondWith404: true, // a 404 for a path no route matches
    coerceDataFromSchema: true, // a query "3" becomes 3 for a number
    exposeErrors: false, // 5xx messages and stacks; always off in production
    maxBodySize: 1024 * 1024, // bytes; 10 MB when left out
    trustInboundTraceparent: false, // continue a caller's trace from its header
  })
  // @snippet end ea-options
}

export async function fastifyOptions(app: FastifyInstance, logger: Logger) {
  // @snippet start ea-fastify-options
  await app.register(pikkuFastifyPlugin, {
    pikku: { logger, logRoutes: true, maxBodySize: 1024 * 1024 },
  })
  // @snippet end ea-fastify-options
}
