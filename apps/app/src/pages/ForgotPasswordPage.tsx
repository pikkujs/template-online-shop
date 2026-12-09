import type { FC } from 'react'
import type { I18nString } from '@pikku/react'
import { Link } from '@tanstack/react-router'
import { useForm } from '@tanstack/react-form'
import { useMutation } from '@tanstack/react-query'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { TextLink } from '@/components/TextLink'
import { AuthShell } from '@/components/AuthShell'
import { Button } from '@/components/ui/button'
import { TextField } from '@/components/ui/field'
import { requestPasswordReset } from '@/lib/auth'

const validEmail = (value: string): I18nString | undefined => {
  if (!value.trim()) return m.validation__required()
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? undefined : m.validation__email_invalid()
}

export const ForgotPasswordPage: FC = () => {
  useLocale()
  const appName = m.app__name()

  const request = useMutation({ mutationFn: (email: string) => requestPasswordReset(email) })

  const form = useForm({
    defaultValues: { email: '' },
    onSubmit: ({ value }) => request.mutate(value.email),
  })

  const footer = (
    <>
      {m.auth__forgot__footer_prompt()}{' '}
      <TextLink to="/app/login">
        {m.auth__forgot__footer_action()}
      </TextLink>
    </>
  )

  // Deliberately the same confirmation whether or not the address has an account:
  // telling an anonymous caller which emails are registered is account enumeration.
  if (request.isSuccess) {
    return (
      <AuthShell
        appName={appName}
        title={m.auth__forgot__sent_title()}
        description={m.auth__forgot__sent_description({ email: request.variables })}
        footer={footer}
      >
        <Button asChild variant="outline" block>
          <Link to="/app/login">{m.auth__forgot__footer_action()}</Link>
        </Button>
      </AuthShell>
    )
  }

  return (
    <AuthShell
      appName={appName}
      title={m.auth__forgot__title()}
      description={m.auth__forgot__description()}
      footer={footer}
    >
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          event.stopPropagation()
          void form.handleSubmit()
        }}
      >
        <div className="flex flex-col gap-4">
          <form.Field name="email" validators={{ onChange: ({ value }) => validEmail(value) }}>
            {(field) => (
              <TextField
                label={m.common__email()}
                placeholder={m.common__email_placeholder()}
                value={field.state.value}
                onChange={(event) => field.handleChange(event.currentTarget.value)}
                onBlur={field.handleBlur}
                error={field.state.meta.errors[0] as I18nString | undefined}
                type="email"
                autoComplete="email"
              />
            )}
          </form.Field>

          {request.isError ? (
            <p role="alert" className="text-sm text-destructive">
              {m.auth__forgot__error()}
            </p>
          ) : null}

          <Button type="submit" loading={request.isPending} block>
            {m.auth__forgot__cta()}
          </Button>
        </div>
      </form>
    </AuthShell>
  )
}
