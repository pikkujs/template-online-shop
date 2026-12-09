import { PikkuMCPServer } from '@pikku/modelcontextprotocol'
import mcpJSON from '#pikku/mcp/mcp.gen.json' with { type: 'json' }
import { startShop } from './start-shop.js'

const { logger } = await startShop()

// for a client that starts your server as a process and talks to it over stdin and stdout
const server = new PikkuMCPServer(
  {
    name: 'shop',
    version: '1.0.0',
    mcpJSON,
    capabilities: { tools: {}, resources: {}, prompts: {} },
  },
  logger,
)
await server.init()
await server.connectStdio()
