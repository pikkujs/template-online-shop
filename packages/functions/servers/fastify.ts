import Fastify from 'fastify'
import pikkuFastifyPlugin from '@pikku/fastify-plugin'
import { startShop } from './start-shop.js'

const { logger } = await startShop()

const app = Fastify()
app.get('/health', async () => 'ok')
// a catch-all route: your own routes still match first
await app.register(pikkuFastifyPlugin, { pikku: { logger } })
await app.listen({ port: 3000 })
