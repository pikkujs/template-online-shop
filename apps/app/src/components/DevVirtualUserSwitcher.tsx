import type { FC } from 'react'
import { Button } from './ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from './ui/dropdown-menu'
import { useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery } from '@tanstack/react-query'
import { devVirtualUsers, signInAsVirtualUser } from '@/lib/auth'
import { asI18n, m } from '@/i18n/messages'

// Dev-only floating "Sign in as" switcher: one click signs in as any declared
// scenario virtual user (no password), so you can view the app as each user kind.
// Renders nothing in production or when the server offers none.
export const DevVirtualUserSwitcher: FC = () => {
  const navigate = useNavigate()
  const { data: virtualUsers = [] } = useQuery({
    queryKey: ['dev-virtual-users'],
    queryFn: devVirtualUsers,
  })
  const signIn = useMutation({
    mutationFn: (id: string) => signInAsVirtualUser(id),
    onSuccess: () => navigate({ to: '/app' }),
  })
  if (virtualUsers.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button size="sm" variant="secondary" className="fixed end-4 bottom-4 z-50 shadow-md">
          {m.dev_virtual_users__cta()}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="end">
        <DropdownMenuLabel>{m.dev_virtual_users__label()}</DropdownMenuLabel>
        {virtualUsers.map((virtualUser) => {
          const busy = signIn.isPending && signIn.variables === virtualUser.id
          return (
            <DropdownMenuItem
              key={virtualUser.id}
              disabled={signIn.isPending}
              onSelect={() => signIn.mutate(virtualUser.id)}
            >
              <span className="text-sm font-medium">
                {asI18n(busy ? `${virtualUser.name} …` : virtualUser.name)}
              </span>
              {virtualUser.jobTitle ? (
                <span className="text-xs text-muted-foreground">{asI18n(virtualUser.jobTitle)}</span>
              ) : null}
            </DropdownMenuItem>
          )
        })}
        {signIn.isError ? (
          <p role="alert" className="px-2 pt-1 pb-1.5 text-xs text-destructive">
            {m.dev_virtual_users__error()}
          </p>
        ) : null}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
