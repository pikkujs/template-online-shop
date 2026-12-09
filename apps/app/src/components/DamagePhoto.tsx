import { useRef, useState, type ChangeEvent, type FC } from 'react'
import { usePikkuFetch } from '@pikku/react'
import { useMutation } from '@tanstack/react-query'
import { ImageUp, Sparkles } from 'lucide-react'
import { usePikkuMutation, usePikkuQuery } from '@sdk/api/pikku-react-query.gen'
import { m, asI18n } from '@/i18n/messages'
import { useLocale } from '@/i18n/config'
import { Alert } from './ui/alert'
import { Button } from './ui/button'

/** The same allowlist the server enforces; checked here only to fail before uploading. */
const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const
type PhotoType = (typeof PHOTO_TYPES)[number]
const isPhotoType = (type: string): type is PhotoType =>
  (PHOTO_TYPES as readonly string[]).includes(type)

/**
 * A private photo on an order: ask for an upload URL, PUT the bytes straight at
 * storage, then tell the server the key — the bytes never pass through the API.
 * Reading it back goes through `getDamagePhotoUrl`, whose permission is what
 * decides who may see it, and the assistant can be asked to describe it.
 */
export const DamagePhoto: FC<{ orderId: string }> = ({ orderId }) => {
  useLocale()
  const pikkuFetch = usePikkuFetch()
  const input = useRef<HTMLInputElement>(null)

  // A 404 here means "no photo yet", which is the normal state, not an error.
  const photo = usePikkuQuery('getDamagePhotoUrl', { orderId }, { retry: false })
  const requestUpload = usePikkuMutation('requestDamagePhotoUpload')
  const savePhoto = usePikkuMutation('saveDamagePhoto')
  const describe = usePikkuMutation('describeDamagePhoto')
  const [failed, setFailed] = useState(false)

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!isPhotoType(file.type)) throw new Error('unsupported type')
      const target = await requestUpload.mutateAsync({
        orderId,
        fileName: file.name,
        contentType: file.type,
      })
      const { fileKey } = await pikkuFetch.uploadFile(target, file, file.type)
      await savePhoto.mutateAsync({ orderId, fileKey, contentType: file.type })
    },
    onMutate: () => {
      setFailed(false)
      describe.reset()
    },
    onSuccess: () => void photo.refetch(),
    onError: () => setFailed(true),
  })

  const onPick = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) upload.mutate(file)
  }

  const url = photo.data?.url ?? null
  const description = describe.data?.description ?? null

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted-foreground">{m.order__damage_body()}</p>

      {url ? (
        <img
          src={url}
          alt={m.order__damage_alt()}
          className="max-h-72 w-full rounded-md border bg-muted object-contain"
        />
      ) : null}

      {failed ? <Alert tone="danger">{m.order__damage_failed()}</Alert> : null}
      {describe.isError ? <Alert tone="warning">{m.assistant__unavailable()}</Alert> : null}
      {description ? (
        <p className="rounded-md bg-muted px-3.5 py-3 text-sm leading-relaxed whitespace-pre-wrap">
          {asI18n(description)}
        </p>
      ) : null}

      <input
        ref={input}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        onChange={onPick}
        className="sr-only"
        tabIndex={-1}
        aria-hidden
      />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          loading={upload.isPending}
          onClick={() => input.current?.click()}
        >
          <ImageUp aria-hidden />
          {url ? m.order__damage_replace() : m.order__damage_choose()}
        </Button>
        {url ? (
          <Button
            variant="ghost"
            size="sm"
            loading={describe.isPending}
            onClick={() => describe.mutate({ orderId })}
          >
            <Sparkles aria-hidden />
            {m.order__damage_describe()}
          </Button>
        ) : null}
      </div>
    </div>
  )
}
