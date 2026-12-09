import * as React from 'react'
import type { I18nString } from '@pikku/react'
import { Eye, EyeOff } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { GatedProps } from '@/lib/i18n-props'
import { m } from '@/i18n/messages'
import { Input } from './input'
import { Label } from './label'

type FieldProps = {
  label?: I18nString
  /** Shown under the control and announced with it. Wins over nothing; loses to `error`. */
  description?: I18nString
  /** A validation message. Marks the control invalid and replaces the description. */
  error?: I18nString
  className?: string
}

/**
 * Label, control and message, wired together: the label targets the control, the
 * message is the control's description, and an error sets `aria-invalid`. The
 * render prop hands those attributes over so any control can sit inside.
 */
function Field({
  label,
  description,
  error,
  className,
  id: givenId,
  children,
}: FieldProps & {
  id?: string
  children: (control: {
    id: string
    'aria-invalid'?: true
    'aria-describedby'?: string
  }) => React.ReactElement
}) {
  const autoId = React.useId()
  const id = givenId ?? autoId
  const messageId = `${id}-message`
  const message = error ?? description
  return (
    <div data-slot="field" className={cn('flex min-w-0 flex-col gap-1.5', className)}>
      {label ? <Label htmlFor={id}>{label}</Label> : null}
      {children({
        id,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': message ? messageId : undefined,
      })}
      {message ? (
        <p
          id={messageId}
          className={cn('text-[0.8125rem] leading-snug', error ? 'text-destructive' : 'text-muted-foreground')}
        >
          {message}
        </p>
      ) : null}
    </div>
  )
}

type InputFieldProps = FieldProps &
  Omit<GatedProps<'input'>, 'className'> & {
    inputClassName?: string
  }

function TextField({ label, description, error, className, inputClassName, id, ...props }: InputFieldProps) {
  return (
    <Field label={label} description={description} error={error} className={className} id={id}>
      {(control) => <Input {...props} {...control} className={inputClassName} />}
    </Field>
  )
}

/** A password input with a show/hide toggle, so a mistyped password can be checked. */
function PasswordField({
  label,
  description,
  error,
  className,
  inputClassName,
  id,
  ...props
}: Omit<InputFieldProps, 'type'>) {
  const [visible, setVisible] = React.useState(false)
  return (
    <Field label={label} description={description} error={error} className={className} id={id}>
      {(control) => (
        <div className="relative">
          <Input
            {...props}
            {...control}
            type={visible ? 'text' : 'password'}
            className={cn('pe-10', inputClassName)}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? m.common__hide_password() : m.common__show_password()}
            aria-pressed={visible}
            className="absolute inset-y-0 end-0 flex w-10 cursor-pointer items-center justify-center rounded-e-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/40"
          >
            {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
      )}
    </Field>
  )
}

export { Field, TextField, PasswordField }
