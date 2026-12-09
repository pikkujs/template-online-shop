import type { FC } from 'react'
import type { I18nNode } from '@pikku/react'
import { Link, type LinkProps } from '@tanstack/react-router'
import { cn } from '@/lib/utils'

/** An inline router link inside running text: underlined, so it reads as a link without colour. */
export const TextLink: FC<{ to: LinkProps['to']; children: I18nNode; className?: string }> = ({
  to,
  children,
  className,
}) => (
  <Link
    to={to}
    className={cn(
      'rounded-sm font-medium text-foreground underline decoration-foreground/30 underline-offset-[3px] outline-none hover:decoration-foreground focus-visible:ring-3 focus-visible:ring-ring/40',
      className,
    )}
  >
    {children}
  </Link>
)
