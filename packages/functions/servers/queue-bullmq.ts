// every function and route pikku all found, registered on import
import '#pikku/pikku-bootstrap.gen.js'
import { createLocalServices } from '#pikku/pikku-local-services.gen.js'
import { createBunSqliteKysely } from '@pikku/kysely-bun-sqlite'
import { BullServiceFactory } from '@pikku/queue-bullmq'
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

// no argument means Redis on localhost:6379; pass ioredis options to change it
const bull = new BullServiceFactory({ host: process.env.REDIS_HOST ?? 'localhost' })
await bull.init()

// the services come first: registerQueues takes its logger from them
await createSingletonServices(config, {
  ...platform,
  queueService: bull.getQueueService(),
})
await bull.getQueueWorkers().registerQueues()

process.on('SIGTERM', async () => {
  await bull.close()
  process.exit(0)
})
