/**
 * Recording and reading analytics for the Analytics and telemetry page on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { z } from 'zod'
import { LogLevel } from '@pikku/core/services'
import { pikkuSessionlessFunc } from '#pikku/function'
import { pikkuServices } from '#pikku/setup'

// @snippet start an-record
export const completeCheckout = pikkuSessionlessFunc({
  description: 'Count a finished checkout.',
  input: z.object({ totalCents: z.number().int() }),
  func: async ({ analytics }, { totalCents }) => {
    // stamped with the caller, the function and the trace,
    // and written once the call has finished
    await analytics!.record({
      name: 'checkout_completed',
      amount: totalCents / 100,
      currency: 'GBP',
    })
  },
})
// @snippet end an-record

export const debugServices = pikkuServices(async (_config, existingServices) => {
  // @snippet start an-debug
  // with no sink, events go to the logger at debug level
  existingServices.logger!.setLevel(LogLevel.debug)
  // @snippet end an-debug
  return {}
})
