import { fetch as pikku } from '@pikku/core/http'
import { startShop } from './start-shop.js'

await startShop()

// bun run serves a default export that has a fetch
export default {
  port: 3000,
  async fetch(request: Request) {
    const { pathname } = new URL(request.url)
    if (pathname === '/health') return new Response('ok')
    // a web Request in, a web Response out
    return pikku(request)
  },
}
