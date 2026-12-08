/**
 * The remote half of the CLI page on pikku.dev: a command that asks the machine it
 * was typed on for something, and a client program that agrees to answer.
 */
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { executeRawCLIViaChannel } from '@pikku/core/cli/channel'
import { CorePikkuWebsocket } from '@pikku/websocket'
import { pikkuSessionlessFunc } from '#pikku/function'

// @snippet start cli-remote-ask
// Runs on the server. On a remote run, channel is the socket the command came in on.
export const tagRelease = pikkuSessionlessFunc({
  func: async ({ logger }, _data, { channel }) => {
    // asks the user's machine, which refuses anything it did not offer
    const sha = await channel?.remote('gitSha')
    logger.info({ release: sha })
    return { sha }
  },
})
// @snippet end cli-remote-ask

// @snippet start cli-remote-client
// Your own client program, for when the server may call back into this machine
export async function shopRemote(args: string[]) {
  const ws = new WebSocket(process.env.PIKKU_WS_URL ?? 'wss://shop.example.com/api/cli/shop')

  return executeRawCLIViaChannel({
    pikkuWS: new CorePikkuWebsocket(ws),
    args,
    capabilities: {
      // runs without asking
      gitSha: {
        needsApproval: false,
        execute: () => execSync('git rev-parse HEAD').toString().trim(),
      },
      // a bare function asks the user every time
      readFile: ({ path }: { path: string }) => readFileSync(path, 'utf8'),
    },
  })
}
// @snippet end cli-remote-client
