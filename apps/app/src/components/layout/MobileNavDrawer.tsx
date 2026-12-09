import { useEffect, useState, type FC } from 'react'
import { Menu } from 'lucide-react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { Wordmark } from '../Wordmark'
import { Button } from '../ui/button'
import { Separator } from '../ui/separator'
import { Sheet, SheetContent, SheetTrigger } from '../ui/sheet'
import { ShellSettings } from './ShellSettings'
import { usePhone } from './mobileLayout'
import { NavList, type NavItem } from './nav'

/**
 * The alternative to `MobileTabBar` — a burger opening the nav as a side drawer. An
 * app mounts exactly one of the two; see AGENTS.md for which to pick.
 *
 * Renders both the burger and the drawer, so it drops into a phone-only header:
 * `<header className="sticky top-0 flex items-center border-b md:hidden"
 * style={{ height: MOBILE_HEADER_HEIGHT }}>`. The header's `md:hidden` keeps the
 * decision in CSS rather than a client-only one. A shell using this needs no foot
 * spacer.
 */
export const MobileNavDrawer: FC<{ items: NavItem[] }> = ({ items }) => {
  useLocale()
  const [opened, setOpened] = useState(false)
  const phone = usePhone()

  useEffect(() => {
    if (!phone) setOpened(false)
  }, [phone])

  return (
    <Sheet open={opened} onOpenChange={setOpened}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="md:hidden" aria-label={m.app_shell__menu()}>
          <Menu aria-hidden />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" title={m.app_shell__menu()} className="gap-4 p-4">
        <Wordmark name={m.app__name()} size={20} />
        <NavList items={items} onNavigate={() => setOpened(false)} />
        <Separator />
        <ShellSettings />
      </SheetContent>
    </Sheet>
  )
}
