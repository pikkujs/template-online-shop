import { asI18n, m } from '@/i18n/messages'
import { orderStatus } from '@/i18n/i18n-enum.gen'

// @snippet start i18n-messages-usage
export function AccountHeader({ shopName, role }: { shopName: string; role: string }) {
  return (
    <div>
      {/* A fixed message */}
      <p>{m.preferences__language()}</p>
      {/* A parameterized message */}
      <p>{m.account__role({ role: asI18n(role) })}</p>
      {/* A server-provided name has no message: brand it explicitly */}
      <p>{asI18n(shopName)}</p>
    </div>
  )
}
// @snippet end i18n-messages-usage

// @snippet start enum-label-lookup
// A status the database enum knows about: the generated map is exhaustive, so
// the label is a message accessor called at render time.
export function OrderStatusLabel({ status }: { status: keyof typeof orderStatus }) {
  return <p>{orderStatus[status]()}</p>
}

// An open server value (it may be newer than this build): guard before the
// lookup, and fall back to the raw value branded with asI18n.
export function OpenStatusLabel({ status }: { status: string }) {
  const label = status in orderStatus ? orderStatus[status as keyof typeof orderStatus]() : undefined
  return <p>{label ?? asI18n(status)}</p>
}
// @snippet end enum-label-lookup
