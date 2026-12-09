import { pikkuWorkflowGraph } from '#pikku/workflow/pikku-workflow-types.gen.js'

// @snippet start workflowGraph
/**
 * The nightly housekeeping pass, declared as a graph rather than code: each
 * node names an RPC and says what feeds it, so the shape is data the console
 * can draw.
 */
export const nightlyHousekeeping = pikkuWorkflowGraph({
  // A schedule starts this with no user, so it says so.
  auth: false,
  description: 'Sweep abandoned baskets, then report the day',
  tags: ['reports'],
  nodes: {
    sweep: 'cleanupAbandonedBaskets',
    report: 'dailySalesReport',
  },
  config: {
    sweep: {
      next: 'report',
    },
    report: {},
  },
})
// @snippet end workflowGraph
