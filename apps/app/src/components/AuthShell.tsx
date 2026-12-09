import type { FC } from 'react'
import type { I18nNode, I18nString } from '@pikku/react'
import { useLocale } from '@/i18n/config'
import { Card } from './ui/card'
import { Wordmark } from './Wordmark'

// The CHROME shared by every auth screen — sign in, sign up, forgot password,
// reset password. Only the form in the middle differs, so the design lives here
// once: restyle this file and all four screens move together. Never re-create
// this frame inside a page; pass the form as children.
type AuthShellProps = {
  appName: I18nString
  title: I18nString
  description: I18nString
  footer: I18nNode
  children: I18nNode
}

export const AuthShell: FC<AuthShellProps> = (props) => {
  useLocale()

  return (
    <main className="grid min-h-svh place-items-center bg-background px-4 py-10 sm:px-8">
      <div className="flex w-full max-w-[23.75rem] flex-col gap-6">
        <div className="flex justify-center">
          <Wordmark name={props.appName} />
        </div>

        <Card className="flex flex-col gap-6 p-6 shadow-sm sm:p-7">
          <div>
            <h1 className="text-[1.3125rem] leading-tight font-[650] tracking-[-0.025em]">
              {props.title}
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {props.description}
            </p>
          </div>

          {props.children}
        </Card>

        <p className="text-center text-sm text-muted-foreground">{props.footer}</p>
      </div>
    </main>
  )
}
