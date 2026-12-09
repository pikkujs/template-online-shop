import * as React from 'react'
import { cn } from '@/lib/utils'
import type { GatedProps } from '@/lib/i18n-props'

/** A placeholder while data loads. `data-slot="skeleton"` is what browser steps wait on. */
function Skeleton({ className, ...props }: GatedProps<'div'>) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden
      className={cn('animate-pulse rounded-md bg-muted', className)}
      {...props}
    />
  )
}

export { Skeleton }
