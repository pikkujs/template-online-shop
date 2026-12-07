import { defineFeatureFlags } from '#pikku/scopes'

// Every flag the shop declares. The names become the generated union that a
// function's `featureFlag` is checked against.
defineFeatureFlags({
  sandboxes: {
    description: 'Per-user sandbox environments',
  },
  calendar: {
    description: 'The shared calendar',
    anyOf: ['catalogue:read', 'orders:read'],
  },
})
