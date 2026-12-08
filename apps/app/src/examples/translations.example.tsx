import { Button, Text } from '@pikku/mantine/core'
import { sep } from '@pikku/react'
import { asI18n, m } from '@/i18n/messages'

// @snippet start tr-gate
export function AddButton({ name }: { name: string }) {
  return (
    <>
      <Button>{m.catalogue__add()}</Button>

      {/* @ts-expect-error a bare string is not a message, so it does not compile */}
      <Button>Add to basket</Button>

      {/* data from the server is said to be data, not copy */}
      <Text>{asI18n(name)}</Text>
    </>
  )
}
// @snippet end tr-gate

// @snippet start tr-sep
export function Breadcrumb({ category, name }: { category: string; name: string }) {
  // punctuation is not translated, and sep only takes punctuation
  return (
    <Text>
      {asI18n(category)}
      {sep(' · ')}
      {asI18n(name)}
    </Text>
  )
}
// @snippet end tr-sep
