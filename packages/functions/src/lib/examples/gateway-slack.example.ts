/**
 * Short examples for the Slack adapter on the gateway page of pikku.dev.
 * Type-checked with the rest of the package, and left out of codegen by `**\/*.example.ts`.
 * `botTokens` stands for wherever your install flow keeps each workspace's token.
 */
import {
  RECOMMENDED_BOT_SCOPES,
  SlackGatewayAdapter,
  SlackGatewayHelper,
  buildSlackInstallUrl,
  exchangeSlackOAuthCode,
  parseSlashCommand,
  respondToSlashCommand,
  verifySlackSignature,
} from '@pikku/gateway-slack'
import type { GatewayInboundMessage } from '@pikku/core/gateway'
import { UnauthorizedError } from '@pikku/core/errors'
import { pikkuSessionlessFunc } from '#pikku/function'
import { pikkuMiddleware } from '#pikku/middleware'

declare const botTokens: {
  get(teamId: string): Promise<string | null>
  save(teamId: string, token: string): Promise<void>
}

// @snippet start sl-adapter
// One adapter serves every workspace: Slack sends a team_id with each event
export const slackAdapter = new SlackGatewayAdapter({
  signingSecret: process.env.SLACK_SIGNING_SECRET!,
  tokenResolver: (teamId) => botTokens.get(teamId),
})
// @snippet end sl-adapter

// @snippet start sl-reply
export const answerInSlack = pikkuSessionlessFunc({
  func: async (_services, message: GatewayInboundMessage) => {
    // bound to this message's workspace, channel and thread
    const slack = new SlackGatewayHelper(message, slackAdapter)
    await slack.sendText('Looking that up…')
    await slack.send(slack.replyBlocks([]))
  },
})
// @snippet end sl-reply

// @snippet start sl-install
export const slackInstall = pikkuSessionlessFunc({
  auth: false,
  func: async () => ({
    url: buildSlackInstallUrl({
      clientId: process.env.SLACK_CLIENT_ID!,
      scopes: RECOMMENDED_BOT_SCOPES,
      redirectUri: 'https://shop.example.com/slack/callback',
    }),
  }),
})

export const slackCallback = pikkuSessionlessFunc({
  auth: false,
  func: async (_services, { code }: { code: string }) => {
    const install = await exchangeSlackOAuthCode({
      clientId: process.env.SLACK_CLIENT_ID!,
      clientSecret: process.env.SLACK_CLIENT_SECRET!,
      code,
      redirectUri: 'https://shop.example.com/slack/callback',
    })
    // what tokenResolver reads later
    await botTokens.save(install.teamId, install.botToken)
    return { teamName: install.teamName }
  },
})
// @snippet end sl-install

// @snippet start sl-slash
export const slackStock = pikkuSessionlessFunc({
  auth: false,
  func: async (_services, data: unknown) => {
    // /shop stock cup  ->  subcommand 'stock', argsList ['cup']
    const command = parseSlashCommand(data)
    if (command.subcommand !== 'stock') {
      // Slack wants an answer within three seconds
      return { response_type: 'ephemeral', text: 'Try /shop stock <item>' }
    }
    // slower work: answer later through the response URL
    void respondToSlashCommand(command.responseUrl, {
      response_type: 'in_channel',
      text: `Checking ${command.argsList.join(' ')}…`,
    })
    return { response_type: 'ephemeral', text: 'On it.' }
  },
})
// @snippet end sl-slash

// @snippet start sl-signature
export const slackSigned = pikkuMiddleware(
  async (_services, { http }, next) => {
    const request = http?.request
    const body = new TextDecoder().decode(await request?.arrayBuffer())
    const ok = await verifySlackSignature(
      process.env.SLACK_SIGNING_SECRET!,
      request?.header('x-slack-signature') ?? '',
      request?.header('x-slack-request-timestamp') ?? '',
      body
    )
    if (!ok) throw new UnauthorizedError('Invalid Slack request signature')
    await next()
  }
)
// @snippet end sl-signature
