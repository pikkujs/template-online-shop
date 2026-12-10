// every function and route pikku all found, registered on import
import '#pikku/pikku-bootstrap.gen.js'
import { createLocalServices } from '#pikku/pikku-local-services.gen.js'
import { createBunSqliteKysely } from '@pikku/kysely-bun-sqlite'
import { NatsServiceFactory } from '@pikku/queue-nats'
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

// the stream holds this prefix's jobs; duplicateWindowMs is how long a jobId dedupes
const nats = new NatsServiceFactory({
  servers: process.env.NATS_URL ?? 'nats://localhost:4222',
  streamName: 'pikku-jobs',
  subjectPrefix: 'pikku',
  duplicateWindowMs: 10 * 60 * 1000,
})
await nats.init()

// the services come first: registerQueues takes its logger from them
await createSingletonServices(config, {
  ...platform,
  queueService: nats.getQueueService(),
})
await nats.getQueueWorkers().registerQueues()

process.on('SIGTERM', async () => {
  await nats.close()
  process.exit(0)
})
