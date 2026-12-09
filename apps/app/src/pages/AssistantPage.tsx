import type { FC } from 'react'
import { Card } from '@/components/ui/card'
import { PageHeader } from '@/components/ui/page-header'
import { AgentChat } from '@/components/AgentChat'
import { m } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'

/**
 * The shop assistant's page.
 *
 * The chat itself lives in `AgentChat`, because this page used to BE the chat —
 * hardcoded to `/agents/shop`, which is why the other two agents had no screen.
 */
export const AssistantPage: FC = () => {
  useLocale()
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <PageHeader title={m.assistant__title()} description={m.assistant__subtitle()} />
      <Card className="p-5">
        <AgentChat agent="shop" />
      </Card>
    </div>
  )
}
