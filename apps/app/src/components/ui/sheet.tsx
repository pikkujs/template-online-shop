import * as React from 'react'
import * as DialogPrimitive from '@radix-ui/react-dialog'
import type { I18nString } from '@pikku/react'
import { cn } from '@/lib/utils'

/**
 * A panel that slides in from an edge — the nav drawer and the phone's bottom
 * sheets. Built on Radix Dialog, so focus moves in, Escape closes it and focus
 * returns to whatever opened it.
 */
const Sheet = DialogPrimitive.Root
const SheetTrigger = DialogPrimitive.Trigger
const SheetClose = DialogPrimitive.Close

const sideClasses = {
  left: 'inset-y-0 start-0 h-full w-[min(18rem,85vw)] border-e data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left rtl:data-[state=open]:slide-in-from-right rtl:data-[state=closed]:slide-out-to-right',
  bottom:
    'inset-x-0 bottom-0 max-h-[85svh] rounded-t-xl border-t data-[state=open]:slide-in-from-bottom data-[state=closed]:slide-out-to-bottom',
}

function SheetContent({
  side = 'left',
  title,
  className,
  overlayClassName,
  overlayStyle,
  children,
  forceMount,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Content>, 'title'> & {
  side?: keyof typeof sideClasses
  /** Read out when the sheet opens. Hidden: the visible heading is the caller's. */
  title: I18nString
  overlayClassName?: string
  overlayStyle?: React.CSSProperties
}) {
  return (
    <DialogPrimitive.Portal forceMount={forceMount}>
      <DialogPrimitive.Overlay
        forceMount={forceMount}
        style={overlayStyle}
        className={cn(
          'fixed inset-0 z-40 bg-black/45 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0',
          // A kept-mounted sheet stays in the DOM while shut; its overlay must not.
          forceMount && 'data-[state=closed]:hidden',
          overlayClassName,
        )}
      />
      <DialogPrimitive.Content
        forceMount={forceMount}
        aria-describedby={undefined}
        className={cn(
          'fixed z-50 flex flex-col bg-background shadow-lg outline-none data-[state=open]:animate-in data-[state=open]:duration-300 data-[state=open]:ease-out data-[state=closed]:animate-out data-[state=closed]:duration-200',
          sideClasses[side],
          className,
        )}
        {...props}
      >
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

export { Sheet, SheetTrigger, SheetClose, SheetContent }
