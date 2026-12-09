import type { I18nNode, I18nString } from '@pikku/react'
import { cn } from '@/lib/utils'

/** Every screen opens the same way: a left-aligned h1 over one muted line. */
export function PageHeader({
  title,
  description,
  actions,
  className,
}: {
  title: I18nString
  description?: I18nString
  actions?: I18nNode
  className?: string
}) {
  return (
    <header className={cn('flex flex-wrap items-end justify-between gap-x-6 gap-y-3', className)}>
      <div className="min-w-0">
        <h1 className="text-[1.75rem] leading-tight font-[650] tracking-[-0.02em] sm:text-[1.875rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1 max-w-[62ch] text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {actions}
    </header>
  )
}
