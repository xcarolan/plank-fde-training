import Anthropic from "@anthropic-ai/sdk";
import OpenAI from "openai";
import { config } from "@/lib/config";

/** A model a provider serves, with its published price in USD per million tokens. */
export type Model = {
  id: string;
  inputPerMillion: number;
  outputPerMillion: number;
};

/** What to send to a provider. Omit `model` to use the provider's default. */
export type Completion = {
  model?: string;
  system?: string;
  prompt: string;
  maxTokens?: number;
};

export type TokensUsed = { input: number; output: number };

export type Provider = {
  name: string;
  /** The first model is the default. */
  models: [Model, ...Model[]];
  /** Streams text to `onText` as it arrives; resolves with the tokens used. */
  stream(
    completion: Completion,
    onText: (text: string) => void,
  ): Promise<TokensUsed>;
};

/** Looks up the model a completion asks for, or the provider's default. */
export function resolveModel(provider: Provider, id?: string): Model {
  if (!id) return provider.models[0];
  const model = provider.models.find((m) => m.id === id);
  if (!model) throw new Error(`${provider.name} has no model "${id}"`);
  return model;
}

/** Cost in USD of the tokens used on a model. */
export function cost(model: Model, used: TokensUsed): number {
  return (
    (used.input * model.inputPerMillion +
      used.output * model.outputPerMillion) /
    1_000_000
  );
}

/** Connection settings for a factory. The key defaults to the one in config. */
export type ProviderOptions = {
  apiKey?: string;
  fetch?: typeof fetch;
};

// The SDKs retry rate limits (429) and server errors (5xx) with backoff.
const maxRetries = 3;

export function anthropic(options: ProviderOptions = {}): Provider {
  return {
    name: "Anthropic",
    models: [
      { id: "claude-sonnet-5-5", inputPerMillion: 2, outputPerMillion: 10 },
      { id: "claude-opus-5-5", inputPerMillion: 4, outputPerMillion: 20 },
      { id: "claude-haiku-5-5", inputPerMillion: 0.1, outputPerMillion: 0.5 },
    ],
    async stream(completion, onText) {
      const model = resolveModel(this, completion.model);
      const client = new Anthropic({
        apiKey: options.apiKey ?? config.anthropicApiKey,
        fetch: options.fetch,
        maxRetries,
      });
      const stream = client.messages
        .stream({
          model: model.id,
          max_tokens: completion.maxTokens ?? 16000,
          system: completion.system,
          messages: [{ role: "user", content: completion.prompt }],
        })
        .on("text", onText);
      // The final message's usage comes from the closing message_delta event.
      const { usage } = await stream.finalMessage();
      return { input: usage.input_tokens, output: usage.output_tokens };
    },
  };
}

export function openai(options: ProviderOptions = {}): Provider {
  return {
    name: "OpenAI",
    models: [
      { id: "gpt-6.2-sol", inputPerMillion: 2, outputPerMillion: 10 },
      { id: "gpt-6.3-astra", inputPerMillion: 8, outputPerMillion: 40 },
      { id: "gpt-6-luna", inputPerMillion: 0.1, outputPerMillion: 0.5 },
    ],
    async stream(completion, onText) {
      const model = resolveModel(this, completion.model);
      const client = new OpenAI({
        apiKey: options.apiKey ?? config.openaiApiKey,
        fetch: options.fetch,
        maxRetries,
      });
      const stream = await client.chat.completions.create({
        model: model.id,
        max_completion_tokens: completion.maxTokens ?? 16000,
        messages: [
          ...(completion.system
            ? [{ role: "system" as const, content: completion.system }]
            : []),
          { role: "user", content: completion.prompt },
        ],
        stream: true,
        // Without this the stream never reports usage.
        stream_options: { include_usage: true },
      });
      let used: TokensUsed = { input: 0, output: 0 };
      for await (const chunk of stream) {
        const text = chunk.choices[0]?.delta?.content;
        if (text) onText(text);
        // Usage arrives on the last chunk, which has no choices.
        if (chunk.usage) {
          used = {
            input: chunk.usage.prompt_tokens,
            output: chunk.usage.completion_tokens,
          };
        }
      }
      return used;
    },
  };
}
