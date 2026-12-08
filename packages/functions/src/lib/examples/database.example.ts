/**
 * Examples for the website's Database page.
 * Files named *.example.ts are type-checked but ignored by `pikku all`.
 */
import { deriveKEK } from '@pikku/core/crypto-utils'
import { ClassificationCrypto, createClassificationPlugin } from '@pikku/kysely'
import type { Kysely } from 'kysely'
import { pikkuFunc } from '#pikku/function'
import { pikkuConfig } from '#pikku/setup'
import { classificationManifest } from '#pikku/db/classification.gen.js'
import type { DB } from '#pikku/db/schema.gen.js'

// @snippet start db-log-refused
export const debugRestockAlert = pikkuFunc<{ restockAlertId: string }, void>({
  func: async ({ kysely, logger }, { restockAlertId }) => {
    const alert = await kysely
      .selectFrom('restockAlert')
      .select(['restockAlertId', 'email'])
      .where('restockAlertId', '=', restockAlertId)
      .executeTakeFirstOrThrow()

    // refused by `pikku all --security`: PKU954, personal data into a log
    logger.info({ email: alert.email })
  },
})
// @snippet end db-log-refused

// @snippet start db-encrypt-plugin
export const withColumnEncryption = async (
  kysely: Kysely<DB>,
  passphrase: string,
  salt: string,
) => {
  const kek = await deriveKEK(passphrase, salt)
  const crypto = new ClassificationCrypto({
    resolveKEK: async () => ({ kek, keyVersion: 1 }),
  })
  const plugin = createClassificationPlugin({
    manifest: classificationManifest,
    crypto,
  })
  return { crypto, kysely: kysely.withPlugin(plugin) }
}
// @snippet end db-encrypt-plugin

// @snippet start db-encrypt-write
export const addRestockPhone = async (
  { kysely, crypto }: Awaited<ReturnType<typeof withColumnEncryption>>,
  restockAlertId: string,
  phone: string,
) => {
  await kysely
    .updateTable('restockAlert')
    // plain text here is refused; reading the column back decrypts it
    .set({ phone: await crypto.encryptColumn('contact', phone) })
    .where('restockAlertId', '=', restockAlertId)
    .execute()
}
// @snippet end db-encrypt-write

// @snippet start db-postgres
export const createPostgresConfig = pikkuConfig(async () => ({
  port: 4003,
  hostname: '0.0.0.0',
  postgresUrl: process.env.DATABASE_URL,
}))
// @snippet end db-postgres
