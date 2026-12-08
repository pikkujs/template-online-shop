// every function and route pikku all found, registered on import
import '#pikku/pikku-bootstrap.gen.js'
import { createLocalServices } from '#pikku/pikku-local-services.gen.js'
import { createBunSqliteKysely } from '@pikku/kysely-bun-sqlite'
import type { DB } from '#pikku/db/schema.gen.js'
import { createConfig } from '../src/config.js'
import { createSingletonServices } from '../src/services.js'

export async function startShop() {
  const config = await createConfig()
  const kysely = createBunSqliteKysely<DB>({
    filename: process.env.SHOP_DB ?? '.pikku-runtime/dev.db',
  })
  // the services pikku dev would hand you, over your database
  const platform = await createLocalServices({}, { kysely })
  return createSingletonServices(config, platform)
}
