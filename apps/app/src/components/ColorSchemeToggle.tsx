import type { FC } from 'react'
import { Moon, Sun } from 'lucide-react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { useColorScheme } from '@/lib/color-scheme'
import { Button } from './ui/button'

export const ColorSchemeToggle: FC = () => {
  useLocale()
  const [, toggle] = useColorScheme()

  // Both glyphs render and CSS picks one, so the server HTML is already right
  // whichever scheme the head script applied before hydration.
  return (
    <Button
      variant="outline"
      size="icon-sm"
      aria-label={m.preferences__color_scheme()}
      onClick={toggle}
    >
      <Sun aria-hidden className="hidden dark:block" />
      <Moon aria-hidden className="dark:hidden" />
    </Button>
  )
}
