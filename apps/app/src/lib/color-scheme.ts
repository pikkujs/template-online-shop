import { useCallback, useSyncExternalStore } from 'react'
import active from '@project/theme/active.json'

/**
 * Light or dark, as a `.dark` class on <html> — the switch theme.css keys its
 * dark tokens on. The choice is kept in localStorage under this key, and an
 * inline script in the document head applies it before first paint so a dark
 * reader never sees a light flash.
 */
export const COLOR_SCHEME_KEY = 'app-color-scheme'

export type ColorScheme = 'light' | 'dark'

// The scheme the active theme was designed in (`structure.defaultColorScheme` in
// packages/theme/themes/<id>.json), so a dark-first theme boots dark.
const themeSpecs = import.meta.glob<{ structure?: { defaultColorScheme?: string } }>(
  '../../../../packages/theme/themes/*.json',
  { eager: true, import: 'default' },
)
const activeSpec = Object.entries(themeSpecs).find(([path]) => path.endsWith(`/${active.id}.json`))?.[1]
export const defaultColorScheme: ColorScheme =
  activeSpec?.structure?.defaultColorScheme === 'dark' ? 'dark' : 'light'

/** Inlined into <head>. A saved choice wins; otherwise the theme's own scheme. */
export const colorSchemeScript = `try{var s=localStorage.getItem('${COLOR_SCHEME_KEY}')||'${defaultColorScheme}';if(s==='dark')document.documentElement.classList.add('dark')}catch(e){}`

const listeners = new Set<() => void>()

function read(): ColorScheme {
  return document.documentElement.classList.contains('dark') ? 'dark' : 'light'
}

export function setColorScheme(next: ColorScheme) {
  document.documentElement.classList.toggle('dark', next === 'dark')
  try {
    localStorage.setItem(COLOR_SCHEME_KEY, next)
  } catch {
    // Private mode: the switch still works for this visit.
  }
  for (const listener of listeners) listener()
}

export function useColorScheme(): [ColorScheme, () => void] {
  const scheme = useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read,
    () => defaultColorScheme,
  )
  const toggle = useCallback(() => setColorScheme(read() === 'dark' ? 'light' : 'dark'), [])
  return [scheme, toggle]
}
