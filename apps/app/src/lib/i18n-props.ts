import type { I18nNode, I18nString } from '@pikku/react'
import type { JSX } from '@pikku/react/i18n-jsx/jsx-runtime'

/**
 * The i18n gate, carried into components.
 *
 * The JSX runtime (`jsxImportSource: "@pikku/react/i18n-jsx"` in tsconfig) refuses
 * a bare string as the text or text attribute of a DOM element. A component that
 * spreads its props onto one has to promise the same, so `<Button>Save</Button>`
 * is a compile error and `<Button>{m.save()}</Button>` is not.
 */

/** A DOM element's props as the gate sees them — use in place of `React.ComponentProps<'div'>`. */
export type GatedProps<E extends keyof JSX.IntrinsicElements> = JSX.IntrinsicElements[E]

/** Attributes whose value is shown to a person or read out by a screen reader. */
type TextAttr =
  | 'title'
  | 'placeholder'
  | 'alt'
  | 'label'
  | 'aria-label'
  | 'aria-description'
  | 'aria-placeholder'
  | 'aria-roledescription'
  | 'aria-valuetext'

/** The same rule for a third-party component's props (a Radix primitive). */
export type WithText<P> = {
  [K in keyof P]: K extends 'children' ? I18nNode : K extends TextAttr ? I18nString : P[K]
}
