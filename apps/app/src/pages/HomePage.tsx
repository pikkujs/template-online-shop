import type { FC } from 'react'
import { Link } from '@tanstack/react-router'
import { ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/ui/page-header'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { useNavItems } from '@/components/layout/nav'

/**
 * The app's front door.
 *
 * This was a centred marketing hero — a headline and a paragraph floating in
 * two thirds of an empty viewport, with nothing to click. That is a landing
 * page, and this is not one: everybody who reaches it is already signed in and
 * came here to do something. So it keeps the same page grammar as every other
 * screen (left-aligned title over a dimmed line) and then does the one useful
 * thing a home screen can do, which is get out of the way.
 *
 * The destinations come from `useNavItems()` rather than a list of their own, so
 * a screen added to the sidebar appears here too instead of quietly not.
 */
export const HomePage: FC = () => {
  useLocale()
  // Everything except this page. Linking home from home is a dead end dressed
  // up as a choice.
  const destinations = useNavItems().filter((item) => item.to !== '/app')

  return (
    <div className="flex flex-col gap-8">
      <PageHeader title={m.home__title()} description={m.home__body()} />

      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {destinations.map(({ to, label, description, Icon }) => (
          <li key={to}>
            {/* The whole tile is the link, so the click area matches the thing
                that looks clickable. */}
            <Link
              to={to}
              className="group flex h-full items-start gap-3.5 rounded-lg border bg-card p-5 shadow-xs transition-[border-color,box-shadow] outline-none hover:border-foreground/25 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/40"
            >
              <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground transition-colors group-hover:text-foreground">
                <Icon aria-hidden size={18} strokeWidth={1.8} />
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                {/* A heading, not plain text. These tiles are the page's sections,
                    and without them every screen was a lone h1 with nothing
                    navigable beneath it. */}
                <h2 className="text-[0.9375rem] leading-snug font-semibold">{label}</h2>
                {description && (
                  <span className="text-sm leading-normal text-muted-foreground">{description}</span>
                )}
              </div>
              <ChevronRight
                aria-hidden
                className="mt-1 size-4 shrink-0 text-muted-foreground/60 transition-transform group-hover:translate-x-0.5 group-hover:text-foreground rtl:rotate-180 rtl:group-hover:-translate-x-0.5"
              />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
