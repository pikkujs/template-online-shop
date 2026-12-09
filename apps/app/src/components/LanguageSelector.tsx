import { asI18n } from '@pikku/react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { supportedLocales } from '@/i18n/config'
import { usePreferences } from '@/contexts/preferences'
import { Select } from './ui/select'

const LOCALE_LABELS: Record<string, string> = {
  en: 'English',
  ar: 'العربية',
  zh: '中文',
  de: 'Deutsch',
}

export function LanguageSelector() {
  useLocale()
  const { locale, setLocale } = usePreferences()

  // A single-locale app has nothing to switch — showing a dead dropdown that
  // "does nothing" reads as broken. Only render once a second locale exists
  // (added via `fabric i18n --add-locale`, which registers it in settings.json).
  if (supportedLocales.length <= 1) return null

  const options = supportedLocales.map((code) => {
    // A language's own name for itself is data, not copy to translate.
    const name = LOCALE_LABELS[code] ?? code.toUpperCase()
    return { value: code, label: asI18n(name) }
  })

  return (
    <Select
      aria-label={m.preferences__language()}
      options={options}
      value={locale}
      onChange={setLocale}
      size="sm"
      className="w-28"
    />
  )
}
