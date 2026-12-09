import * as React from 'react'
import { cva, type VariantProps } from 'class-variance-authority'
import { cn } from '@/lib/utils'
import type { GatedProps, WithText } from '@/lib/i18n-props'

/**
 * A status pill. The fill carries the meaning, so the text is always the theme's
 * own foreground: a tinted label on a tinted fill measured below 4.5:1 for teal
 * and orange, and plain foreground passes on every fill in both schemes.
 */
const badgeVariants = cva(
  'inline-flex shrink-0 items-center gap-1.5 rounded-full font-medium whitespace-nowrap text-foreground',
  {
    variants: {
      tone: {
        neutral: 'bg-muted',
        success: 'bg-teal-500/15 dark:bg-teal-400/20',
        warning: 'bg-orange-500/15 dark:bg-orange-400/20',
        danger: 'bg-red-500/15 dark:bg-red-400/20',
        info: 'bg-blue-500/15 dark:bg-blue-400/20',
        violet: 'bg-violet-500/15 dark:bg-violet-400/20',
      },
      size: {
        sm: 'h-5 px-2 text-[0.6875rem]',
        md: 'h-6 px-2.5 text-xs',
        lg: 'h-7 px-3 text-[0.8125rem]',
      },
    },
    defaultVariants: { tone: 'neutral', size: 'md' },
  },
)

const dotColor: Record<NonNullable<VariantProps<typeof badgeVariants>['tone']>, string> = {
  neutral: 'bg-muted-foreground',
  success: 'bg-teal-600 dark:bg-teal-400',
  warning: 'bg-orange-600 dark:bg-orange-400',
  danger: 'bg-red-600 dark:bg-red-400',
  info: 'bg-blue-600 dark:bg-blue-400',
  violet: 'bg-violet-600 dark:bg-violet-400',
}

export type BadgeTone = NonNullable<VariantProps<typeof badgeVariants>['tone']>

function Badge({
  className,
  tone,
  size,
  children,
  ...props
}: WithText<GatedProps<'span'> & VariantProps<typeof badgeVariants>>) {
  return (
    <span data-slot="badge" className={cn(badgeVariants({ tone, size }), className)} {...props}>
      <span aria-hidden className={cn('size-1.5 rounded-full', dotColor[tone ?? 'neutral'])} />
      {children}
    </span>
  )
}

export { Badge, badgeVariants }
