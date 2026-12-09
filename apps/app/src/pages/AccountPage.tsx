import type { FC } from 'react'
import type { I18nString } from '@pikku/react'
import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { PasswordField } from '@/components/ui/field'
import { PageHeader } from '@/components/ui/page-header'
import { Separator } from '@/components/ui/separator'
import { Skeleton } from '@/components/ui/skeleton'
import { usePikkuQuery } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { changePassword } from '@/lib/auth'

type PasswordFormValues = { currentPassword: string; newPassword: string; confirmPassword: string }

const required = (value: string): I18nString | undefined =>
  value.trim() ? undefined : m.validation__required()

const initials = (name: string | null, email: string): string => {
  const source = name?.trim() || email.split('@')[0] || '?'
  const parts = source.split(/\s+/).filter(Boolean)
  const chars =
    parts.length > 1 ? `${parts[0]![0]}${parts[parts.length - 1]![0]}` : source.slice(0, 2)
  return chars.toUpperCase()
}

export const AccountPage: FC = () => {
  useLocale()

  const session = usePikkuQuery('getSession', {})
  // The stored row, not the session claims. `getSession` reports who the
  // request is authenticated as; this reports what the account record actually
  // says — which is the thing an account page is for, and which nothing could
  // read because the function was never wired.
  const profile = usePikkuQuery('getProfile', null)

  const passwordMutation = useMutation({
    mutationFn: ({ currentPassword, newPassword }: PasswordFormValues) =>
      changePassword(currentPassword, newPassword),
    onSuccess: () => form.reset(),
  })

  const form = useForm({
    defaultValues: {
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    } as PasswordFormValues,
    onSubmit: ({ value }) => passwordMutation.mutate(value),
  })

  return (
    <div className="flex w-full flex-col gap-6">
      <PageHeader title={m.account__title()} description={m.account__description()} />

      {/* The narrow measure belongs to the form, not the page. Applied to the
          wrapper it also centred the heading, so Account was the one screen
          whose h1 sat somewhere different from every other screen's. */}
      <Card className="flex max-w-[32.5rem] flex-col gap-5 p-6 shadow-sm">
        <div className="flex flex-col gap-2">
          <p className="text-sm leading-none font-medium">{m.account__signed_in_as()}</p>
          {session.isPending ? (
            <Skeleton className="h-[2.625rem]" />
          ) : session.data ? (
            <div className="flex h-[2.625rem] flex-nowrap items-center gap-2.5 rounded-md border bg-muted/50 px-3">
              <span
                aria-hidden
                className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-[0.625rem] font-semibold text-primary-foreground"
              >
                {asI18n(initials(session.data.name, session.data.email))}
              </span>
              {/* `truncate` and a shrinkable box, because the seeded virtual user
                  flatters this. `visitor@virtualUsers.local` is 20 characters and at
                  320px the box holds 23, so a real
                  `firstname.lastname@company.com` overruns it — and without
                  these the overrun is silent: the row does not clip and the text
                  does not wrap, so the address simply runs past the border with
                  no ellipsis to admit it. The title attribute keeps the full
                  address reachable. */}
              <span className="min-w-0 truncate text-sm" title={asI18n(session.data.email)}>
                {asI18n(session.data.email)}
              </span>
              {profile.data?.role ? (
                <span className="ms-auto shrink-0 text-sm text-muted-foreground">
                  {m.account__role({ role: profile.data.role })}
                </span>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-destructive">{m.account__error()}</p>
          )}
        </div>

        <Separator />

        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault()
            event.stopPropagation()
            void form.handleSubmit()
          }}
        >
          <form.Field
            name="currentPassword"
            validators={{ onChange: ({ value }) => required(value) }}
          >
            {(field) => (
              <PasswordField
                label={m.account__current_password()}
                placeholder={m.common__password_placeholder()}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                error={field.state.meta.errors[0] as I18nString | undefined}
                autoComplete="current-password"
              />
            )}
          </form.Field>

          <form.Field
            name="newPassword"
            validators={{ onChange: ({ value }) => required(value) }}
          >
            {(field) => (
              <PasswordField
                label={m.account__new_password()}
                placeholder={m.common__password_placeholder()}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                error={field.state.meta.errors[0] as I18nString | undefined}
                autoComplete="new-password"
              />
            )}
          </form.Field>

          <form.Field
            name="confirmPassword"
            validators={{
              onChangeListenTo: ['newPassword'],
              onChange: ({ value, fieldApi }) => {
                if (!value.trim()) return m.validation__required()
                return value === fieldApi.form.getFieldValue('newPassword')
                  ? undefined
                  : m.account__password_mismatch()
              },
            }}
          >
            {(field) => (
              <PasswordField
                label={m.account__confirm_password()}
                placeholder={m.common__password_placeholder()}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                error={field.state.meta.errors[0] as I18nString | undefined}
                autoComplete="new-password"
              />
            )}
          </form.Field>

          {passwordMutation.error ? (
            <p role="alert" className="text-sm text-destructive">
              {m.account__password_error()}
            </p>
          ) : null}
          {passwordMutation.isSuccess ? (
            <p role="status" className="text-sm text-teal-700 dark:text-teal-400">
              {m.account__password_updated()}
            </p>
          ) : null}

          <Button type="submit" loading={passwordMutation.isPending} block className="mt-0.5">
            {m.account__update_password()}
          </Button>
        </form>
      </Card>
    </div>
  )
}
