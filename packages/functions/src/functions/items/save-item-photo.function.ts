import { z } from 'zod'
import { pikkuFunc } from '#pikku/function'
import { NotFoundError } from '@pikku/core/errors'
import { BUCKET } from '../../lib/file-keys.js'

export const SaveItemPhotoInput = z.object({
  itemId: z.string(),
  fileKey: z.string(),
})

export const SaveItemPhotoOutput = z.object({ imageUrl: z.string() })

// @snippet start fi-save
export const saveItemPhoto = pikkuFunc({
  expose: true,
  description: 'Show an uploaded photo on the item.',
  scopes: ['catalogue:write'],
  input: SaveItemPhotoInput,
  output: SaveItemPhotoOutput,
  func: async ({ kysely, content }, { itemId, fileKey }) => {
    // only a key this item asked for, and only once the bytes are there
    const folder = `items/${itemId}/`
    const stored = await content.listFilesByPrefix(BUCKET, folder, 'public')
    if (!fileKey.startsWith(folder) || !stored.includes(fileKey)) {
      throw new NotFoundError()
    }
    // a public file has a plain URL that does not expire
    const imageUrl = await content.getDownloadURL({
      bucket: BUCKET,
      key: fileKey,
      visibility: 'public',
    })
    await kysely
      .updateTable('item')
      .set({ imageUrl, updatedAt: new Date().toISOString() })
      .where('itemId', '=', itemId)
      .execute()
    return { imageUrl }
  },
})
// @snippet end fi-save
