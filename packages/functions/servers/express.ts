import express from 'express'
import { pikkuExpressMiddleware } from '@pikku/express-middleware'
import { startShop } from './start-shop.js'

const { logger } = await startShop()

const app = express()
app.use(express.json())
app.get('/health', (_req, res) => {
  res.send('ok')
})
// last: it answers every request that reaches it
app.use(pikkuExpressMiddleware({ logger }))
app.listen(3000)
