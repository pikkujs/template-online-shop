import { useEffect, useState, type ReactNode } from 'react'
import {
  createRootRoute,
  HeadContent,
  Outlet,
  Scripts,
  useRouterState,
  type ErrorComponentProps,
} from '@tanstack/react-router'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { PikkuProvider, createPikku } from '@pikku/react'
import { PikkuFetch } from '@sdk/api/pikku-fetch.gen'
import { PikkuRPC } from '@sdk/api/pikku-rpc.gen'
import { defaultLocale, localeDir, supportedLocales, setActiveLocale } from '@/i18n/config'
import { apiUrl } from '@/lib/env'
import { registerAnalyticsClickListener } from '@/lib/analytics-click'
import { recordEvent } from '@/lib/analytics'
import { PreferencesContext } from '@/contexts/preferences'
import { DefaultErrorPage } from '@/components/DefaultErrorPage'
import { DefaultNotFoundPage } from '@/components/DefaultNotFoundPage'
import { colorSchemeScript } from '@/lib/color-scheme'
import globals from '@/styles/globals.css?url'

const LOCALE_KEY = 'app-locale'

// Root route owns the full HTML document for SSR (<html lang dir> so the tree
// mirrors for RTL locales — every layout class is logical, `ms-`/`pe-`/`start-`,
// so the mirror needs nothing else) and wraps the app in the react-query + Pikku
// providers. Styling is one stylesheet: globals.css, which pulls the theme
// package's tokens into Tailwind.

function referrerOrigin(): string | undefined {
  try {
    return document.referrer ? new URL(document.referrer).origin : undefined
  } catch {
    return undefined
  }
}

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Northwind Supply' },
    ],
    links: [{ rel: 'stylesheet', href: globals }],
  }),
  notFoundComponent: DefaultNotFoundPage,
  // Wrapped in the document, unlike notFoundComponent. A not-found renders
  // through this route's Outlet so it already has <html> and the providers
  // around it; an error *replaces* the root component, so without this wrapper
  // the error page would be returned as a bare fragment — no document, no
  // providers, no stylesheet — exactly when the user is already having a
  // bad time.
  errorComponent: (props: ErrorComponentProps) => (
    <RootDocument>
      <DefaultErrorPage {...props} />
    </RootDocument>
  ),
  component: RootComponent,
})

function RootComponent() {
  return (
    <RootDocument>
      <Outlet />
    </RootDocument>
  )
}

// The HTML document and providers. Takes children rather than rendering <Outlet />
// itself so the error path above can reuse it: only the children differ.
function RootDocument({ children }: { children: ReactNode }) {
  // Seed from the build-time default (i18n/active.json, the language this app's
  // own users speak) so the FIRST paint — server-rendered <html lang dir>
  // included — is already in it, then let a saved preference win after
  // hydration. Widened to string because every consumer here takes one
  // (setLocale, localeDir); `defaultLocale` is a literal union.
  const [locale, setLocaleRaw] = useState<string>(defaultLocale)

  // Sync preferences from localStorage after hydration.
  useEffect(() => {
    const savedLocale = localStorage.getItem(LOCALE_KEY)
    if (
      savedLocale &&
      supportedLocales.includes(savedLocale as (typeof supportedLocales)[number])
    ) {
      setLocaleRaw(savedLocale)
      setActiveLocale(savedLocale as (typeof supportedLocales)[number])
    }
  }, [])

  // Keep <html lang dir> in sync with locale changes after hydration.
  useEffect(() => {
    document.documentElement.lang = locale
    document.documentElement.dir = localeDir(locale)
  }, [locale])

  // One delegated listener for every `data-analytics-click` in the app,
  // including portalled content (modals, menus, dropdowns) — see
  // lib/analytics-click.ts for why it must be capture-phase.
  useEffect(() => registerAnalyticsClickListener(), [])

  // The matched route id (`/app/account`), not `location.pathname`. A pathname
  // carries every id and slug the app has, and `path` is a queryable column on
  // the raw stream — so the pathname version turns one series into thousands
  // and puts identifiers into the analytics store. The route id is the same
  // information at the cardinality of the route table.
  const routeId = useRouterState({
    select: (state) => state.matches.at(-1)?.routeId ?? state.location.pathname,
  })
  useEffect(() => {
    recordEvent('page_viewed', { path: routeId })
  }, [routeId])

  // Fabric console live-preview: the console posts a freshly generated theme.css
  // and it is swapped in without being persisted. Dev only, and only from the
  // page that frames this one — in production nothing may inject CSS.
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const framer = window.location.ancestorOrigins?.[0] ?? referrerOrigin()
    const onMessage = (event: MessageEvent) => {
      const data = event.data
      if (event.source !== window.parent || !framer || event.origin !== framer) return
      if (data?.source !== 'fabric-console' || data.type !== 'set-theme-css') return
      let style = document.getElementById('theme-preview')
      if (!style) {
        style = document.createElement('style')
        style.id = 'theme-preview'
        document.head.appendChild(style)
      }
      style.textContent = typeof data.css === 'string' ? data.css : ''
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const setLocale = (next: string) => {
    localStorage.setItem(LOCALE_KEY, next)
    setLocaleRaw(next)
    setActiveLocale(next as (typeof supportedLocales)[number])
  }

  // Per-render instances keep server requests from sharing client/cache state.
  const [queryClient] = useState(() => new QueryClient())
  const [pikku] = useState(() =>
    createPikku(PikkuFetch, PikkuRPC, {
      serverUrl: apiUrl(),
      credentials: 'include',
    }),
  )

  return (
    // suppressHydrationWarning: the head script adds `.dark` before React loads.
    <html lang={locale} dir={localeDir(locale)} suppressHydrationWarning>
      <head>
        <HeadContent />
        <script dangerouslySetInnerHTML={{ __html: colorSchemeScript }} />
        {/* Fabric's own tab mark (not app-specific — the app's identity is the
            wordmark text, see Wordmark.tsx). Two variants so the tab icon reads
            on both a light and a dark OS/browser chrome, picked natively via
            prefers-color-scheme (no JS); each is a touch smaller/lighter than
            the old single hardcoded-dark version. */}
        <link
          rel="icon"
          media="(prefers-color-scheme: light)"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='10' fill='%2318181b'/%3E%3Cpath d='M10 12h12M10 16h12M10 20h7' stroke='white' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E"
        />
        <link
          rel="icon"
          media="(prefers-color-scheme: dark)"
          href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='10' fill='%23fafafa'/%3E%3Cpath d='M10 12h12M10 16h12M10 20h7' stroke='%2318181b' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E"
        />
      </head>
      <body>
        <PreferencesContext.Provider value={{ locale, setLocale }}>
          <QueryClientProvider client={queryClient}>
            <PikkuProvider pikku={pikku}>{children}</PikkuProvider>
          </QueryClientProvider>
        </PreferencesContext.Provider>
        <Scripts />
      </body>
    </html>
  )
}
