// The platform services module: what a host supplies from outside the app.
//
// logger, variables, secrets, schema and agentRunner are Pikku's own service
// interfaces, so they are chosen here, never in the app's `pikkuServices` factory
// (src/services.ts), which only reads them from `existingServices` and adds the
// shop's own services. `pikku dev` takes this file with `--platform-services`;
// the standalone servers in this folder call it themselves.
import { pikkuPlatformServices } from '@pikku/core/lifecycle'
import {
  JsonConsoleLogger,
  LocalSecretService,
  LocalVariablesService,
} from '@pikku/core/services'
import { CFWorkerSchemaService } from '@pikku/schema-cfworker'

export const createPlatformServices = pikkuPlatformServices(
  async (env, services) => {
    const logger = services.logger ?? new JsonConsoleLogger()
    const variables = services.variables ?? new LocalVariablesService(env)
    const secrets = services.secrets ?? new LocalSecretService(variables)
    const schema = services.schema ?? new CFWorkerSchemaService(logger)

    let agentRunner = services.agentRunner
    if (!agentRunner && env.LITELLM_PROXY_URL && env.LITELLM_API_KEY) {
      // The AI SDKs (~3MB) are stubbed out of non-agent units at bundle time —
      // only units with the `ai-model` capability keep them. So import them
      // dynamically and guard on the module resolving to a real export; in a
      // stubbed unit the import yields `{}` and the runner is simply not built.
      const aiVercel = await import('@pikku/ai-vercel')
      const aiSdk = await import('@ai-sdk/openai-compatible')
      if (aiVercel.VercelAgentRunner && aiSdk.createOpenAICompatible) {
        const litellm = aiSdk.createOpenAICompatible({
          name: 'litellm',
          baseURL: env.LITELLM_PROXY_URL,
          apiKey: env.LITELLM_API_KEY,
        })
        agentRunner = new aiVercel.VercelAgentRunner({
          openai: (modelId: string) => litellm.chatModel(modelId),
          anthropic: (modelId: string) => litellm.chatModel(modelId),
          google: (modelId: string) => litellm.chatModel(modelId),
          deepseek: (modelId: string) => litellm.chatModel(modelId),
        })
      }
    }

    return { logger, variables, secrets, schema, ...(agentRunner ? { agentRunner } : {}) }
  }
)
