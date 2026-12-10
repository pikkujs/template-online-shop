// every function and route pikku all found, registered on import
import '#pikku/pikku-bootstrap.gen.js'
import { createLocalServices } from '#pikku/pikku-local-services.gen.js'
import { createBunSqliteKysely } from '@pikku/kysely-bun-sqlite'
import { PgBossServiceFactory } from '@pikku/queue-pg-boss'
import type { DB } from '#pikku/db/schema.gen.js'
import { createConfig } from '../src/config.js'
import { createSingletonServices } from '../src/services.js'
import { createPlatformServices } from './platform.js'

const config = await createConfig()
const kysely = createBunSqliteKysely<DB>({ filename: '.pikku-runtime/dev.db' })
const local = await createLocalServices({}, { kysely })
const platform = {
  ...local,
  ...(await createPlatformServices(process.env, local, { requiredServices: [] })),
}

// a connection string, or pg-boss options; it creates its own tables on init
const boss = new PgBossServiceFactory(process.env.DATABASE_URL!)
await boss.init()

// the services come first: registerQueues takes its logger from them
await createSingletonServices(config, {
  ...platform,
  queueService: boss.getQueueService(),
})
await boss.getQueueWorkers().registerQueues()

process.on('SIGTERM', async () => {
  await boss.close()
  process.exit(0)
})
