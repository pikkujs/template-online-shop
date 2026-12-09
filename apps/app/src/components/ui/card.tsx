import * as React from 'react'
import { Slot } from '@radix-ui/react-slot'
import { cn } from '@/lib/utils'
import type { GatedProps } from '@/lib/i18n-props'

/**
 * A bordered surface. Padding is the caller's: a table wants none, a form wants
 * room. `asChild` puts the surface on the single child instead — an <article>, a
 * router <Link> — so the semantics are the content's, not a wrapper div's.
 */
function Card({
  className,
  asChild = false,
  ...props
}: GatedProps<'div'> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : 'div'
  return (
    <Comp
      data-slot="card"
      className={cn('rounded-lg border bg-card text-card-foreground shadow-xs', className)}
      {...props}
    />
  )
}

/** The heading of a section card: one step below the page's h1. */
function CardTitle({ className, ...props }: GatedProps<'h2'>) {
  return (
    <h2
      data-slot="card-title"
      className={cn('text-[0.9375rem] leading-snug font-semibold tracking-[-0.01em]', className)}
      {...props}
    />
  )
}

function CardDescription({ className, ...props }: GatedProps<'p'>) {
  return (
    <p
      data-slot="card-description"
      className={cn('text-sm leading-relaxed text-muted-foreground', className)}
      {...props}
    />
  )
}

export { Card, CardTitle, CardDescription }
