import * as React from 'react'
import * as SelectPrimitive from '@radix-ui/react-select'
import type { I18nString } from '@pikku/react'
import { Check, ChevronDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { controlClasses } from './input'
import { Field } from './field'

export type SelectOption = { value: string; label: I18nString }

type SelectProps = {
  options: SelectOption[]
  value: string | null
  onChange: (value: string) => void
  id?: string
  className?: string
  size?: 'sm' | 'default'
  disabled?: boolean
  'aria-label'?: I18nString
  'aria-invalid'?: true
  'aria-describedby'?: string
}

/** A single-choice list. Always has a value once there is one to pick: no deselect. */
function Select({
  options,
  value,
  onChange,
  id,
  className,
  size = 'default',
  disabled,
  ...aria
}: SelectProps) {
  return (
    <SelectPrimitive.Root value={value ?? undefined} onValueChange={onChange} disabled={disabled}>
      <SelectPrimitive.Trigger
        id={id}
        {...aria}
        className={cn(
          controlClasses,
          'cursor-pointer items-center justify-between gap-2 text-start data-[placeholder]:text-muted-foreground [&>span]:truncate',
          size === 'sm' ? 'h-8 px-2.5 text-[0.8125rem] sm:text-[0.8125rem]' : 'h-9',
          className,
        )}
      >
        <SelectPrimitive.Value />
        <SelectPrimitive.Icon asChild>
          <ChevronDown aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="relative z-50 max-h-(--radix-select-content-available-height) min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border bg-popover text-popover-foreground shadow-md data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
        >
          <SelectPrimitive.Viewport className="p-1">
            {options.map((option) => (
              <SelectPrimitive.Item
                key={option.value}
                value={option.value}
                className="relative flex cursor-default items-center rounded-sm py-1.5 ps-2 pe-8 text-sm outline-none select-none data-[highlighted]:bg-muted data-[disabled]:opacity-50"
              >
                <SelectPrimitive.ItemText>{option.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="absolute end-2 inline-flex items-center">
                  <Check aria-hidden className="size-4" />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  )
}

function SelectField({
  label,
  description,
  error,
  className,
  ...props
}: Omit<SelectProps, 'aria-invalid' | 'aria-describedby' | 'id'> & {
  label?: I18nString
  description?: I18nString
  error?: I18nString
}) {
  return (
    <Field label={label} description={description} error={error} className={className}>
      {(control) => <Select {...props} {...control} />}
    </Field>
  )
}

export { Select, SelectField }
