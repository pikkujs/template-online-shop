import * as React from 'react'
import { cn } from '@/lib/utils'
import type { GatedProps } from '@/lib/i18n-props'

/** A rule. With children it becomes a labelled divider ("or"). */
function Separator({ className, children, ...props }: GatedProps<'div'>) {
  if (!children) {
    return <div role="separator" className={cn('h-px w-full shrink-0 bg-border', className)} {...props} />
  }
  return (
    <div
      role="separator"
      className={cn('flex items-center gap-3 text-xs text-muted-foreground', className)}
      {...props}
    >
      <span className="h-px flex-1 bg-border" />
      {children}
      <span className="h-px flex-1 bg-border" />
    </div>
  )
}

export { Separator }
