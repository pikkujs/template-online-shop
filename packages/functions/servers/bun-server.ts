import { PikkuBunServer } from '@pikku/bun-server'
import { startShop } from './start-shop.js'

const { logger } = await startShop()

// Pikku owns the server: Bun.serve, with the routes and sockets pikku all found
const server = new PikkuBunServer(
  { port: 3000, hostname: '0.0.0.0', healthCheckPath: '/health' },
  logger,
)
// stops the singleton services first, then exits
server.enableExitOnSignals()
await server.init()
await server.start()
