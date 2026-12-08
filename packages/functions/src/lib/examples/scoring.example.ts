import { pikkuAgentJudge } from '#pikku/agent'

// Examples for the website's scorers page. `*.example.ts` is ignored by `pikku all`, so this file is
// type-checked but never inspected or run.

// @snippet start sc-reference-judge
// Grades against the right answer, which only a test can supply,
// so it is never sampled on live traffic
export const quotesTheRightPrice = pikkuAgentJudge({
  name: 'quotes-the-right-price',
  description: 'Is the price in the answer the one in the answer key?',
  model: 'claude-sonnet-4-5',
  goal: 'Quote the price of the item the shopper asked about.',
  requiresReference: true,
  // replaces the prompt Pikku would write from `goal`
  prompt: ({ input, output, reference }) =>
    `The shopper asked: ${input}\nThe assistant said: ${output}\n` +
    `The right price is ${reference}. Score 1 if the answer quotes it, else 0.`,
})
// @snippet end sc-reference-judge
