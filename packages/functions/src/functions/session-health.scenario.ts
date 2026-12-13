import { pikkuScenario } from '#pikku/scenarios'

/**
 * A scenario is a story of RPC calls told through a synthetic virtual user (an
 * "virtual user" — one exists per virtual user declared with defineVirtualUsers). Every step runs over
 * the REAL transport with the virtual user's session cookie, so a passing scenario
 * proves the deployed API works exactly as a signed-in user would experience it.
 *
 * Run it with `pikku scenario run local` (`pikku dev`
 * sets up the virtual user key pair the plugin in src/auth.ts checks against).
 * It signs ANY defined virtual user in and reads their own session: virtual user sign-in,
 * session cookie, authed RPC, and session mapping in one pass — a ready-made
 * health check for staging or production.
 *
 * It names the starter's `visitor`. A scenario compiles to a graph, and the graph
 * names its virtual user, so it cannot pick "the first one the app defines" at run
 * time. When you replace the seeded `visitor` with your own role virtual users,
 * point this at one of them.
 */
export const sessionHealthScenario = pikkuScenario<void, { email: string; userId: string }>({
  title: 'Session health (scenario)',
  tags: ['scenario'],
  func: async (_services, _input, { scenario, virtualUsers }) => {
    if (!virtualUsers?.visitor) {
      throw new Error(
        'sessionHealthScenario needs the `visitor` virtual user — run via `pikku scenario run <environment>`',
      )
    }
    const session = await scenario.do(
      'a virtual user signs in and reads their session',
      'getSession',
      {},
      { virtualUser: virtualUsers.visitor },
    )
    return { email: session.email, userId: session.userId }
  },
})
