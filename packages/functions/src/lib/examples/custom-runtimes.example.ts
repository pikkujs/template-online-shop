/**
 * Short examples for writing a runtime of your own, on the existing-app page of pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 * The request, response, job and socket are whatever your runtime hands you.
 */
import { fetchData } from '@pikku/core/http'
import type { PikkuHTTPRequest, PikkuHTTPResponse } from '@pikku/core/http'
import { runQueueJob } from '@pikku/core/queue'
import type { QueueJob } from '@pikku/core/queue'
import { getScheduledTasks, runScheduledTask } from '@pikku/core/scheduler'
import { runLocalChannel } from '@pikku/core/channel/local'
import type { PikkuLocalChannelHandler } from '@pikku/core/channel/local'

// @snippet start cr-http
// Your runtime wraps its own request and response in the PikkuHTTPRequest and
// PikkuHTTPResponse interfaces. fetchData finds the route, runs the checks and
// writes the answer, or the mapped error, to the response.
export const handleHTTP = (
  request: PikkuHTTPRequest,
  response: PikkuHTTPResponse
) => fetchData(request, response, { respondWith404: true })
// @snippet end cr-http

// @snippet start cr-queue
// Call this from your worker's processor. Without updateProgress, progress is logged.
export const processJob = (
  job: QueueJob,
  report: (progress: number | string | object) => Promise<void>
) => runQueueJob({ job, updateProgress: report })
// @snippet end cr-queue

// @snippet start cr-cron
// What to schedule, and what to call on each tick
export const taskNames = () => [...getScheduledTasks().keys()]

export const onTick = (name: string) => runScheduledTask({ name })
// @snippet end cr-cron

interface Socket {
  send(data: string): void
  close(): void
}

// @snippet start cr-channel
export const upgrade = async (
  request: PikkuHTTPRequest,
  response: PikkuHTTPResponse
) => {
  // undefined means the channel was refused, and the response says why
  return runLocalChannel({
    channelId: crypto.randomUUID(),
    request,
    response,
  })
}

export const onOpen = (
  channelHandler: PikkuLocalChannelHandler,
  socket: Socket
) => {
  channelHandler.registerOnSend((data) => socket.send(JSON.stringify(data)))
  channelHandler.registerOnClose(() => socket.close())
  return channelHandler.open()
}

export const onMessage = async (
  channelHandler: PikkuLocalChannelHandler,
  socket: Socket,
  text: string
) => {
  // a function's direct answer comes back here
  const result = await channelHandler.message(text)
  if (result) socket.send(JSON.stringify(result))
}

export const onClose = (channelHandler: PikkuLocalChannelHandler) =>
  channelHandler.close()
// @snippet end cr-channel
