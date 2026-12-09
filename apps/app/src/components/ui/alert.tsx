import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { CircleAlert, CircleCheck, Info, TriangleAlert } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { GatedProps, WithText } from '@/lib/i18n-props'

const alertVariants = cva(
  'flex items-start gap-2.5 rounded-md border px-3.5 py-3 text-sm leading-snug text-foreground',
  {
    variants: {
      tone: {
        info: 'border-blue-500/25 bg-blue-500/8',
        success: 'border-teal-500/30 bg-teal-500/10',
        warning: 'border-amber-500/35 bg-amber-500/10',
        danger: 'border-red-500/30 bg-red-500/8',
      },
    },
    defaultVariants: { tone: 'info' },
  },
)

const icons = {
  info: Info,
  success: CircleCheck,
  warning: TriangleAlert,
  danger: CircleAlert,
}

const iconColor = {
  info: 'text-blue-600 dark:text-blue-400',
  success: 'text-teal-600 dark:text-teal-400',
  warning: 'text-amber-600 dark:text-amber-400',
  danger: 'text-red-600 dark:text-red-400',
}

/** An inline message. Errors and warnings interrupt a screen reader; the rest wait their turn. */
function Alert({
  className,
  tone,
  children,
  ...props
}: WithText<GatedProps<'div'> & VariantProps<typeof alertVariants>>) {
  const key = tone ?? 'info'
  const Icon = icons[key]
  return (
    <div
      data-slot="alert"
      role={key === 'danger' || key === 'warning' ? 'alert' : 'status'}
      className={cn(alertVariants({ tone }), className)}
      {...props}
    >
      <Icon aria-hidden className={cn('mt-px size-4 shrink-0', iconColor[key])} />
      <div className="min-w-0">{children}</div>
    </div>
  )
}

export { Alert }
