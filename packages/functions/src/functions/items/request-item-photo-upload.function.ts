import { z } from 'zod'
import { pikkuFunc } from '#pikku/function'
import { BUCKET, buildFileKey } from '../../lib/file-keys.js'

export const ItemPhotoType = z.enum(['image/jpeg', 'image/png', 'image/webp'])

export const RequestItemPhotoUploadInput = z.object({
  itemId: z.string(),
  fileName: z.string().min(1),
  // getUploadURL does not check the type, so this list is the check
  contentType: ItemPhotoType,
})

export const RequestItemPhotoUploadOutput = z.object({
  uploadUrl: z.string(),
  uploadMethod: z.enum(['PUT', 'POST']).optional(),
  uploadHeaders: z.record(z.string(), z.string()).optional(),
  fileKey: z.string(),
})

// @snippet start fi-upload-url
export const requestItemPhotoUpload = pikkuFunc({
  expose: true,
  description: 'A URL to upload a photo of an item to.',
  scopes: ['catalogue:write'],
  input: RequestItemPhotoUploadInput,
  output: RequestItemPhotoUploadOutput,
  func: async ({ content }, { itemId, fileName, contentType }) => {
    // the server picks the key, so a caller cannot choose where the bytes land
    const fileKey = buildFileKey(`items/${itemId}`, fileName)
    const { uploadUrl, uploadMethod, uploadHeaders } = await content.getUploadURL({
      bucket: BUCKET,
      fileKey,
      contentType,
      visibility: 'public',
    })
    return { uploadUrl, uploadMethod, uploadHeaders, fileKey }
  },
})
// @snippet end fi-upload-url
