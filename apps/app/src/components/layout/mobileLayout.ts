import { useSyncExternalStore } from 'react'

/** Below Tailwind's `md`. Agrees with every `md:hidden` / `max-md:` in the shell. */
export const PHONE_QUERY = '(max-width: 47.999rem)'

export const TAB_BAR_HEIGHT = 56

/** Height of the phone-only header a shell adds when it uses `MobileNavDrawer`. */
export const MOBILE_HEADER_HEIGHT = 56

/** The bar's full foot, home-indicator inset included. Sheets stop here. */
export const TAB_BAR_FOOT = `calc(${TAB_BAR_HEIGHT / 16}rem + env(safe-area-inset-bottom, 0px))`

/**
 * For behaviour CSS cannot express — closing an open surface when the viewport
 * grows past the breakpoint. NOT for deciding what to render: the server cannot
 * know the viewport and answers `false`, so gate rendering with `md:hidden` instead.
 */
export function usePhone(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(PHONE_QUERY)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false,
  )
}
