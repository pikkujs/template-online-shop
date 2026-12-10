import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import { S3Content } from '@pikku/aws-services'
import { B2Content } from '@pikku/backblaze'

// Display-only: `*.example.ts` is ignored by `pikku all`, so this file is type-checked but never run.
// The content service is one of Pikku's own services, so the host supplies it from its platform services
// module. The app's `pikkuServices` factory never builds one: it reads `content` from `existingServices`.

export const createPlatformServices = pikkuPlatformServices((env, services) => {
  if (env.CONTENT_BACKEND === 'b2') {
    // @snippet start fi-b2
    const content = new B2Content(
      {
        applicationKeyId: env.B2_KEY_ID!,
        applicationKey: env.B2_KEY!,
        bucketId: env.B2_BUCKET_ID!,
      },
      services.logger!
    )
    // @snippet end fi-b2
    return { content }
  }
  if (env.CONTENT_BACKEND === 's3') {
    // @snippet start fi-s3
    // S3 behind CloudFront, chosen here and not in the app
    const content = new S3Content(
      { bucketName: 'shop-files', region: 'eu-west-1' },
      services.logger!,
      {
        keyPairId: env.CLOUDFRONT_KEY_PAIR_ID!,
        privateKey: env.CLOUDFRONT_PRIVATE_KEY!,
      }
    )
    // @snippet end fi-s3
    return { content }
  }
  return {}
})
