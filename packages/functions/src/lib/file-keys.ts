import type { ContentBucket } from '#pikku/backends/api/content-buckets.gen.js'

/** The one bucket the shop keeps files in, listed under content.buckets in pikku.config.json. */
export const BUCKET: ContentBucket = 'shop'

// @snippet start fi-file-key
export const buildFileKey = (folder: string, fileName: string): string => {
  // the caller's name survives only as a cleaned-up suffix
  const safeName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(-80)
  return `${folder}/${crypto.randomUUID()}-${safeName}`
}
// @snippet end fi-file-key
