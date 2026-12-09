import { useEffect, useState, type FC } from 'react'
import type { I18nNode, I18nString } from '@pikku/react'
import { Link } from '@tanstack/react-router'
import { Ellipsis } from 'lucide-react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { cn } from '@/lib/utils'
import { Wordmark } from '../Wordmark'
import { Separator } from '../ui/separator'
import { MobileSheet } from './MobileSheet'
import { ShellSettings } from './ShellSettings'
import { TAB_BAR_HEIGHT, usePhone } from './mobileLayout'
import { NavList, useActiveNavPath, type NavItem } from './nav'

/** Five is the platform limit and the fifth slot keeps labels legible at 320px. */
const MAX_TABS = 4

export interface MobileTab {
  key: string
  icon: I18nNode
  label: I18nString
  active?: boolean
  onClick: () => void
  /** How the bar puts this surface away when another tab is tapped. */
  close?: () => void
}

const tabClasses = (active: boolean) =>
  cn(
    'flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-[3px] outline-none transition-colors duration-150 [-webkit-tap-highlight-color:transparent] focus-visible:bg-muted',
    active ? 'text-foreground' : 'text-muted-foreground',
  )

const TabLabel: FC<{ children: I18nString; active: boolean }> = ({ children, active }) => (
  <span
    className={cn(
      'max-w-full truncate text-[0.625rem] leading-none',
      active ? 'font-semibold' : 'font-medium',
    )}
  >
    {children}
  </span>
)

/**
 * The phone's foot bar. Mount it once in the AppShell; it hides itself from `md` up.
 *
 * Destinations get what's left of `MAX_TABS` after More and any `extraTabs`, and the
 * rest overflow into the More sheet — so adding screens can never break the layout.
 * The bar owns mutual exclusion between surfaces, since only it can see all of them.
 *
 * @param extraTabs - Slots for surfaces a scaffold adds later (page options, search).
 */
export const MobileTabBar: FC<{
  items: NavItem[]
  extraTabs?: MobileTab[]
}> = ({ items, extraTabs }) => {
  useLocale()
  const activePath = useActiveNavPath(items)
  const phone = usePhone()
  const [moreOpen, setMoreOpen] = useState(false)

  useEffect(() => {
    if (!phone) setMoreOpen(false)
  }, [phone])

  const slots = Math.max(1, MAX_TABS - 1 - (extraTabs?.length ?? 0))
  const destinations = items.slice(0, slots)
  const overflow = items.slice(slots)
  const overflowActive = overflow.some((item) => item.to === activePath)

  const closeExtras = (except?: string) => {
    for (const tab of extraTabs ?? []) if (tab.key !== except) tab.close?.()
  }

  return (
    <>
      {/* `md:hidden`, not `usePhone`, so the server-rendered HTML is already correct.
          `pointer-events-auto` because an open sheet is modal, which switches
          pointer events off for the rest of the page — the bar must stay live. */}
      <nav
        data-tab-bar
        aria-label={m.app_shell__menu()}
        className="pointer-events-auto fixed inset-x-0 bottom-0 z-50 flex items-stretch border-t bg-background/95 pb-[env(safe-area-inset-bottom,0px)] backdrop-blur-md md:hidden"
        style={{ height: `calc(${TAB_BAR_HEIGHT / 16}rem + env(safe-area-inset-bottom, 0px))` }}
      >
        {destinations.map(({ to, label, Icon }) => {
          const active = to === activePath && !moreOpen
          return (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true }}
              aria-current={to === activePath ? 'page' : undefined}
              onClick={() => {
                setMoreOpen(false)
                closeExtras()
              }}
              className={tabClasses(active)}
            >
              <Icon aria-hidden size={20} strokeWidth={active ? 2.1 : 1.8} />
              <TabLabel active={active}>{label}</TabLabel>
            </Link>
          )
        })}

        {extraTabs?.map(({ key, icon, label, active, onClick }) => (
          <button
            type="button"
            key={key}
            // aria-pressed, not aria-current: these toggle a surface, not a location.
            aria-pressed={active}
            onClick={() => {
              setMoreOpen(false)
              closeExtras(key)
              onClick()
            }}
            className={tabClasses(active ?? false)}
          >
            {icon}
            <TabLabel active={active ?? false}>{label}</TabLabel>
          </button>
        ))}

        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={moreOpen}
          onClick={() => {
            closeExtras()
            setMoreOpen((open) => !open)
          }}
          className={tabClasses(moreOpen || overflowActive)}
        >
          <Ellipsis aria-hidden size={20} strokeWidth={1.8} />
          <TabLabel active={moreOpen || overflowActive}>{m.nav__more()}</TabLabel>
        </button>
      </nav>

      <MobileSheet opened={moreOpen} onClose={() => setMoreOpen(false)} title={m.nav__more()}>
        <div className="flex flex-col gap-3 p-4">
          <div className="mx-auto mb-1 h-1 w-9 rounded-full bg-border" aria-hidden />
          <Wordmark name={m.app__name()} size={20} />
          {overflow.length > 0 ? (
            <>
              <NavList items={overflow} onNavigate={() => setMoreOpen(false)} />
              <Separator />
            </>
          ) : null}
          <ShellSettings />
        </div>
      </MobileSheet>
    </>
  )
}
