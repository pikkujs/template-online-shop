import { createContext, useContext } from 'react'

export interface PreferencesContextValue {
  locale: string
  setLocale: (locale: string) => void
}

export const PreferencesContext = createContext<PreferencesContextValue>({
  locale: 'en',
  setLocale: () => {},
})

export function usePreferences(): PreferencesContextValue {
  return useContext(PreferencesContext)
}
