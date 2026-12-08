/**
 * The content service beyond the item photo, for the Files page on pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 */
import { Readable } from 'node:stream'
import { z } from 'zod'
import { S3Content } from '@pikku/aws-services'
import { B2Content } from '@pikku/backblaze'
import { NotFoundError } from '@pikku/core/errors'
import { pikkuFunc, pikkuSessionlessFunc } from '#pikku/function'
import { pikkuServices } from '#pikku/setup'
import { BUCKET } from '../file-keys.js'
import { isOrderOwner } from '../../wirings/shop.security.js'

const OrderInput = z.object({ orderId: z.string() })

// @snippet start fi-private-url
export const getInvoiceUrl = pikkuFunc({
  description: 'A link to the invoice for one of your orders.',
  // whoever holds the link can read the file until it expires,
  // so this permission is what decides who may read it
  permissions: { owner: isOrderOwner },
  input: OrderInput,
  output: z.object({ url: z.string() }),
  func: async ({ content }, { orderId }) => {
    const url = await content.getDownloadURL({
      bucket: BUCKET,
      key: `invoices/${orderId}.pdf`,
      expiresInSeconds: 300,
    })
    return { url }
  },
})
// @snippet end fi-private-url

// @snippet start fi-write
export const saveInvoice = pikkuSessionlessFunc({
  description: 'Store an invoice the server wrote.',
  input: z.object({ orderId: z.string(), csv: z.string() }),
  func: async ({ content }, { orderId, csv }) => {
    const saved = await content.writeFile({
      bucket: BUCKET,
      key: `invoices/${orderId}.csv`,
      stream: Readable.from([csv]),
    })
    // false, not an exception, when the write failed
    if (!saved) throw new Error(`Could not store the invoice for ${orderId}`)
  },
})
// @snippet end fi-write

// @snippet start fi-read
export const invoiceSize = pikkuSessionlessFunc({
  description: 'How large a stored invoice is.',
  input: OrderInput,
  output: z.object({ bytes: z.number() }),
  func: async ({ content }, { orderId }) => {
    // the whole file in memory, for a function that needs the bytes
    const file = await content.readFileAsBuffer({
      bucket: BUCKET,
      key: `invoices/${orderId}.csv`,
    })
    return { bytes: file.byteLength }
  },
})
// @snippet end fi-read

// @snippet start fi-delete
export const removeItemPhotos = pikkuFunc({
  description: 'Delete every photo uploaded for an item.',
  scopes: ['catalogue:write'],
  input: z.object({ itemId: z.string() }),
  output: z.object({ deleted: z.number() }),
  func: async ({ content }, { itemId }) => {
    const folder = `items/${itemId}/`
    const keys = await content.listFilesByPrefix(BUCKET, folder, 'public')
    if (keys.length === 0) throw new NotFoundError()
    const deleted = await content.deleteByPrefix(BUCKET, folder, 'public')
    return { deleted }
  },
})
// @snippet end fi-delete

export const s3Services = pikkuServices(async (_config, existingServices) => {
  // @snippet start fi-s3
  // keep the content service the runtime passed in, or use S3 behind CloudFront
  const content =
    existingServices.content ??
    new S3Content(
      { bucketName: 'shop-files', region: 'eu-west-1' },
      existingServices.logger!,
      {
        keyPairId: process.env.CLOUDFRONT_KEY_PAIR_ID!,
        privateKey: process.env.CLOUDFRONT_PRIVATE_KEY!,
      },
    )
  // @snippet end fi-s3
  return { content }
})

export const b2Services = pikkuServices(async (_config, existingServices) => {
  // @snippet start fi-b2
  const content =
    existingServices.content ??
    new B2Content(
      {
        applicationKeyId: process.env.B2_KEY_ID!,
        applicationKey: process.env.B2_KEY!,
        bucketId: process.env.B2_BUCKET_ID!,
      },
      existingServices.logger!,
    )
  // @snippet end fi-b2
  return { content }
})
