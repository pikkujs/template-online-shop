import type { FC } from 'react'
import { useMutation } from '@tanstack/react-query'
import { LogOut } from 'lucide-react'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { signOut } from '@/lib/auth'
import { cn } from '@/lib/utils'
import { LanguageSelector } from '../LanguageSelector'
import { ColorSchemeToggle } from '../ColorSchemeToggle'
import { Button } from '../ui/button'

/**
 * Preferences + sign out — the foot of a sidebar, the end of a top bar, and the body
 * of the phone's More sheet or nav drawer.
 *
 * @param orientation - `horizontal` for a header bar with one row to spend.
 */
export const ShellSettings: FC<{ orientation?: 'vertical' | 'horizontal' }> = ({
  orientation = 'vertical',
}) => {
  useLocale()
  const signOutMutation = useMutation({
    mutationFn: signOut,
    // A full load, not a router navigation — drops every cached query and the
    // client's in-memory session along with the cookie.
    onSuccess: () => {
      window.location.href = '/app/login'
    },
  })

  const vertical = orientation === 'vertical'

  const signOutButton = (
    <Button
      variant="ghost"
      size={vertical ? 'default' : 'xs'}
      className={cn('text-muted-foreground hover:text-foreground', vertical && 'justify-start px-2.5')}
      block={vertical}
      loading={signOutMutation.isPending}
      onClick={() => signOutMutation.mutate()}
    >
      <LogOut aria-hidden strokeWidth={1.8} />
      {m.app_shell__sign_out()}
    </Button>
  )

  if (!vertical) {
    return (
      <div className="flex flex-nowrap items-center gap-2">
        <LanguageSelector />
        <ColorSchemeToggle />
        {signOutButton}
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-nowrap items-center gap-2 px-1">
        <LanguageSelector />
        <ColorSchemeToggle />
      </div>
      {signOutButton}
    </div>
  )
}
