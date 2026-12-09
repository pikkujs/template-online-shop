import { pikkuConfig } from '#pikku/setup'

// @snippet start pikkuConfig
// Hosts pass the `variables` service as the first argument, so a Worker (which has no
// `process.env`) reads the same values as `pikku dev`. `variables.get` may be async. The
// servers in `servers/` call this with no argument, so `process.env` is the fallback.
export const createConfig = pikkuConfig(async (variables) => ({
  port: Number(
    (await variables?.get('API_PORT')) ?? process.env.API_PORT ?? 4003
  ),
  hostname: String(
    (await variables?.get('HOST')) ?? process.env.HOST ?? '0.0.0.0'
  ),
}))
// @snippet end pikkuConfig
