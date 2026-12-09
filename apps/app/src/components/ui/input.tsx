import * as React from 'react'
import { cn } from '@/lib/utils'
import type { GatedProps } from '@/lib/i18n-props'

export const controlClasses =
  'flex w-full min-w-0 rounded-md border border-input bg-background px-3 text-base shadow-xs transition-[border-color,box-shadow] outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/15 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/15 sm:text-sm dark:bg-muted/40'

function Input({ className, type, ...props }: GatedProps<'input'>) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(controlClasses, 'h-9 py-1', className)}
      {...props}
    />
  )
}

function Textarea({ className, ...props }: GatedProps<'textarea'>) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(controlClasses, 'field-sizing-content min-h-[4.5rem] resize-none py-2', className)}
      {...props}
    />
  )
}

export { Input, Textarea }
