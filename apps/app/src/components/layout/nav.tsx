import type { FC } from 'react'
import type { I18nString } from '@pikku/react'
import { Link, useRouterState } from '@tanstack/react-router'
import {
  Bot,
  House,
  LayoutGrid,
  ReceiptText,
  ShoppingBasket,
  SlidersHorizontal,
  UserRound,
  type LucideIcon,
} from 'lucide-react'
import type { FileRouteTypes } from '@/routeTree.gen'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { cn } from '@/lib/utils'

/** Every path the router knows, so a nav item to a missing screen is a type error. */
export type AppPath = FileRouteTypes['to']

/** A lucide icon (or anything with the same props), so one definition serves 16px in a list and 20px in the bar. */
export type NavIcon = LucideIcon

export interface NavItem {
  to: AppPath
  label: I18nString
  Icon: NavIcon
  /**
   * One line on what the screen is for.
   *
   * Unused by the sidebar, where the label and icon are the whole affordance,
   * and used by the home page to turn this list into the app's front door. It
   * lives here so navigation stays defined in exactly one place — a second list
   * of destinations is a second thing to forget to update.
   */
  description?: I18nString
}

/**
 * EDIT ME — one entry per screen. The only place navigation is defined.
 *
 * A hook, not a constant, because `useLocale()` re-renders callers on a language
 * switch and labels must be `m.*()` calls (the i18n gate rejects plain strings).
 */
export function useNavItems(): NavItem[] {
  useLocale()
  return [
    { to: '/app', label: m.nav__home(), Icon: House },
    { to: '/app/catalogue', label: m.nav__catalogue(), description: m.nav__catalogue_hint(), Icon: LayoutGrid },
    { to: '/app/basket', label: m.nav__basket(), description: m.nav__basket_hint(), Icon: ShoppingBasket },
    { to: '/app/orders', label: m.nav__orders(), description: m.nav__orders_hint(), Icon: ReceiptText },
    { to: '/app/admin', label: m.nav__admin(), description: m.nav__admin_hint(), Icon: SlidersHorizontal },
    { to: '/app/assistant', label: m.nav__assistant(), description: m.nav__assistant_hint(), Icon: Bot },
    { to: '/app/account', label: m.nav__account(), description: m.nav__account_hint(), Icon: UserRound },
  ]
}

/**
 * The MOST SPECIFIC nav item the URL is under, not the first prefix match — a naive
 * `startsWith` leaves the root `/app` item lit on every child route, so two items
 * look selected at once. The `+ '/'` boundary stops `/app` matching `/apples`.
 */
export function activeNavPath(pathname: string, items: NavItem[]): string | undefined {
  return items
    .map((i) => i.to as string)
    .filter((to) => pathname === to || pathname.startsWith(to + '/'))
    .sort((a, b) => b.length - a.length)[0]
}

export function useActiveNavPath(items: NavItem[]): string | undefined {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  return activeNavPath(pathname, items)
}

/**
 * The vertical nav list — the desktop sidebar, and the overflow inside the phone's
 * More sheet or nav drawer.
 *
 * @param onNavigate - Fires after a tap, for a surface that has to put itself away.
 */
export const NavList: FC<{ items: NavItem[]; onNavigate?: () => void }> = ({
  items,
  onNavigate,
}) => {
  const activePath = useActiveNavPath(items)

  return (
    <ul className="flex flex-col gap-0.5">
      {items.map(({ to, label, Icon }) => {
        const active = to === activePath
        return (
          <li key={to}>
            <Link
              to={to}
              // TanStack's Link lights every ancestor of the current route by
              // default, so `/app` stays styled active on `/app/issues` and two
              // rows look selected at once. `activeNavPath` above already decided
              // which single item wins; this stops the Link from having its own
              // opinion about it.
              activeOptions={{ exact: true }}
              aria-current={active ? 'page' : undefined}
              onClick={onNavigate}
              className={cn(
                'flex h-9 items-center gap-2.5 rounded-md px-2.5 text-sm font-medium text-muted-foreground transition-colors outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40',
                active && 'bg-muted text-foreground',
              )}
            >
              <Icon aria-hidden size={16} strokeWidth={1.8} className="shrink-0" />
              {label}
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
