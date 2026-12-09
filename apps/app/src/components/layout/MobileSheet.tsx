import type { I18nNode, I18nString } from '@pikku/react'
import { cn } from '@/lib/utils'
import { Sheet, SheetContent } from '../ui/sheet'
import { TAB_BAR_FOOT } from './mobileLayout'

/**
 * The bottom sheet every foot-bar tab opens, seated above the bar so the bar stays
 * tappable and a re-tap closes it.
 *
 * Both the sheet and its overlay stop at `TAB_BAR_FOOT`, and a press on the bar is
 * not treated as "outside": the bar's own buttons decide what happens, so tapping
 * another tab switches surface instead of only closing this one.
 *
 * @param fill - Fill the space above the bar, for a surface you work in rather than
 * pick from.
 * @param keepMounted - Keep content mounted while shut, so anything portalling into
 * the sheet has a target before the first open.
 */
export function MobileSheet({
  opened,
  onClose,
  title,
  children,
  fill,
  keepMounted,
}: {
  opened: boolean
  onClose: () => void
  /** Announced when the sheet opens. */
  title: I18nString
  children: I18nNode
  fill?: boolean
  keepMounted?: boolean
}) {
  return (
    <Sheet open={opened} onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="bottom"
        title={title}
        forceMount={keepMounted ? true : undefined}
        overlayStyle={{ bottom: TAB_BAR_FOOT }}
        style={{
          bottom: TAB_BAR_FOOT,
          maxHeight: `calc(100svh - ${TAB_BAR_FOOT} - ${fill ? '1.5rem' : '4rem'})`,
          height: fill ? `calc(100svh - ${TAB_BAR_FOOT} - 1.5rem)` : undefined,
        }}
        className={cn('overflow-y-auto', keepMounted && 'data-[state=closed]:hidden', !fill && 'pb-2')}
        onPointerDownOutside={(event) => {
          if ((event.target as Element | null)?.closest('[data-tab-bar]')) event.preventDefault()
        }}
      >
        {children}
      </SheetContent>
    </Sheet>
  )
}
