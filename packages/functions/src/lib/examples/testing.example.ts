/**
 * Testing examples for the website. `*.example.ts` is ignored by `pikku all`, so nothing here is registered; it is
 * type-checked only.
 */
import type { VirtualUserSession } from '@pikku/playwright'
import { pikkuScenarioStep } from '#pikku/scenarios'
import { wireScheduler } from '#pikku/scheduler'
import { defineVirtualUsers } from '#pikku/scopes/pikku-virtual-users.gen.js'
import {
  tickVirtualUserSchedules,
  virtualUserPlatformSession,
} from '../../scaffold/virtual-user/virtual-user.gen.js'

// @snippet start testing-step-surfaces
export const addsToBasket = pikkuScenarioStep<{ name: string }, void>({
  name: 'addsToBasket',
  description: 'puts one item in the basket',
  template: 'adds the {name} to the basket',
  virtualUser: true,
  // --run default: over the API, signed in as the virtual user
  default: async (_services, { name }, { virtualUser }) => {
    const { items } = await virtualUser.invoke('listItems', { search: name })
    const { basketId } = await virtualUser.invoke('getBasket', {})
    await virtualUser.invoke('addToBasket', {
      basketId,
      itemId: items[0]!.itemId,
      quantity: 1,
    })
  },
  // --run browser: the same sentence, clicked
  browser: async (_services, { name }, { browser }) => {
    const user = browser as VirtualUserSession
    await user.gotoApp('/app/catalogue')
    const card = user.page
      .locator('[class*="mantine-Card-root"]')
      .filter({ hasText: name })
    await card.getByRole('button', { name: 'Add to basket' }).click()
    await user.page.waitForLoadState('networkidle')
  },
})
// @snippet end testing-step-surfaces

// @snippet start testing-step-witness
export const basketHolds = pikkuScenarioStep<{ name: string }, { name: string }>({
  name: 'basketHolds',
  description: 'checks an item is in the basket',
  template: 'has the {name} in the basket',
  virtualUser: true,
  // a `then` runs every witness it can, and they must return the same thing
  default: async (_services, { name }, { virtualUser }) => {
    const { items } = await virtualUser.invoke('getBasket', {})
    if (!items.some((item) => item.name === name)) {
      throw new Error(`The basket has no ${name}`)
    }
    return { name }
  },
  browser: async (_services, { name }, { browser }) => {
    const user = browser as VirtualUserSession
    await user.gotoApp('/app/basket')
    await user.expectText(name)
    return { name }
  },
})
// @snippet end testing-step-witness

// @snippet start testing-virtual-user-dials
defineVirtualUsers({
  nightShift: {
    name: 'Night shift',
    roles: ['support'],
    personality: 'Terse. Works through the queue from the oldest order.',
    goals: ['Clear the refunds waiting since yesterday'],
    disposition: 'careless',
    // moves the dials of the disposition; the rest stay as they were
    tuning: { repeatRate: 0.4, moves: { abandon: 0 } },
    environments: ['local'],
    account: {},
  },
  bannedShopper: {
    name: 'Banned shopper',
    roles: ['customer'],
    // acted upon by scenarios, never run on their own
    runnable: false,
    account: {},
  },
})
// @snippet end testing-virtual-user-dials

// @snippet start testing-virtual-user-tick
// Nothing runs a schedule until you wire this: pikku has no timer of its own.
wireScheduler({
  name: 'virtualUsers',
  schedule: '0 * * * *',
  func: tickVirtualUserSchedules,
  middleware: [virtualUserPlatformSession],
})
// @snippet end testing-virtual-user-tick
