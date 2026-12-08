import { rpc } from '@/pikku/rpc.gen'

// @snippet start fi-browser-upload
export async function uploadItemPhoto(itemId: string, photo: File) {
  const contentType = photo.type as 'image/jpeg' | 'image/png' | 'image/webp'
  const upload = await rpc().invoke('requestItemPhotoUpload', {
    itemId,
    fileName: photo.name,
    contentType,
  })

  // the file is the body, sent straight to the upload URL: the URL is the grant
  const { fileKey } = await rpc().pikkuFetch.uploadFile(upload, photo, contentType)

  const { imageUrl } = await rpc().invoke('saveItemPhoto', { itemId, fileKey })
  return imageUrl // <img src={imageUrl} />
}
// @snippet end fi-browser-upload
