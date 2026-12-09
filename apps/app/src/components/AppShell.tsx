import type { FC } from 'react'
import { Outlet } from '@tanstack/react-router'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { Wordmark } from './Wordmark'
import { MobileTabBar } from './layout/MobileTabBar'
import { NavList, useNavItems } from './layout/nav'
import { ShellSettings } from './layout/ShellSettings'
import { TAB_BAR_FOOT } from './layout/mobileLayout'

/**
 * STARTER-SHELL-DEFAULT — the marker for "this app never picked a silhouette", read
 * by the orchestrator's init-app-chrome (which pre-writes a real shell over it) and
 * by the build-complete gate (which refuses a build still wearing it). Every
 * `fabric scaffold --name shell` recipe replaces this file, so the marker's absence
 * means a silhouette was chosen. Don't delete it to silence the gate — pick a shell.
 */
export const AppShell: FC = () => {
  useLocale()
  const navItems = useNavItems()

  return (
    <div className="min-h-svh md:grid md:grid-cols-[14.75rem_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-svh flex-col gap-1 border-e bg-background p-4 md:flex">
        <div className="px-2.5 py-3">
          <Wordmark name={m.app__name()} size={26} />
        </div>

        <nav aria-label={m.app_shell__menu()} className="mt-2">
          <NavList items={navItems} />
        </nav>

        <div className="mt-auto">
          <ShellSettings />
        </div>
      </aside>

      {/* Flex column so a full-height page can fill the region with `flex-1`.
          The gutter is tighter on a phone: 32px a side would spend a sixth of
          a 390px screen on margins. */}
      <main className="flex min-w-0 flex-col px-4 py-6 sm:px-6 md:px-10 md:py-9">
        <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col">
          <Outlet />
        </div>

        {/* Clears the foot bar. A spacer rather than padding on main, so it can be
            hidden from `md` up instead of leaving dead space on desktop. */}
        <div aria-hidden className="flex-none md:hidden" style={{ height: TAB_BAR_FOOT }} />

        <MobileTabBar items={navItems} />
      </main>
    </div>
  )
}
