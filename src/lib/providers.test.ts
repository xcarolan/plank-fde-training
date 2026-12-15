import type Anthropic from "@anthropic-ai/sdk";
import type OpenAI from "openai";
import { describe, expect, it } from "vitest";
import {
  anthropic,
  cost,
  openai,
  resolveModel,
  type Provider,
} from "@/lib/providers";

type Call = { url: string; body: Record<string, unknown> };

/** A fetch that records each request and replies with the given SSE bodies in turn. */
function fakeFetch(replies: Array<string | number>) {
  const calls: Call[] = [];
  const fetch = async (url: unknown, init?: RequestInit) => {
    calls.push({
      url: String(url),
      body: JSON.parse(String(init?.body)),
    });
    const reply = replies[Math.min(calls.length, replies.length) - 1];
    if (typeof reply === "number") {
      return new Response("{}", { status: reply });
    }
    return new Response(reply, {
      headers: { "content-type": "text/event-stream" },
    });
  };
  return { fetch: fetch as typeof globalThis.fetch, calls };
}

type AnthropicEvent = Anthropic.RawMessageStreamEvent;

function anthropicSse(events: AnthropicEvent[]) {
  return events
    .map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`)
    .join("");
}

function textDelta(text: string, index = 0): AnthropicEvent {
  return {
    type: "content_block_delta",
    index,
    delta: { type: "text_delta", text },
  };
}

const anthropicEvents: AnthropicEvent[] = [
  {
    type: "message_start",
    message: {
      id: "msg_1",
      type: "message",
      role: "assistant",
      model: "claude-sonnet-5-5",
      content: [],
      stop_reason: null,
      stop_sequence: null,
      stop_details: null,
      container: null,
      usage: {
        input_tokens: 25,
        output_tokens: 1,
        cache_creation_input_tokens: null,
        cache_read_input_tokens: null,
        server_tool_use: null,
        service_tier: null,
      },
    } as unknown as Anthropic.Message,
  },
  {
    type: "content_block_start",
    index: 0,
    content_block: { type: "text", text: "", citations: null },
  },
  textDelta("Hel"),
  textDelta("lo, "),
  textDelta("world"),
  { type: "content_block_stop", index: 0 },
  {
    type: "message_delta",
    delta: { stop_reason: "end_turn", stop_sequence: null },
    usage: {
      input_tokens: 25,
      output_tokens: 42,
      cache_creation_input_tokens: null,
      cache_read_input_tokens: null,
      server_tool_use: null,
    },
  } as unknown as AnthropicEvent,
  { type: "message_stop" },
];

type OpenAIChunk = OpenAI.Chat.Completions.ChatCompletionChunk;

function openaiSse(chunks: OpenAIChunk[]) {
  return (
    chunks.map((c) => `data: ${JSON.stringify(c)}\n\n`).join("") +
    "data: [DONE]\n\n"
  );
}

function openaiChunk(
  delta: OpenAIChunk["choices"][number]["delta"],
  extra: Partial<OpenAIChunk> = {},
): OpenAIChunk {
  return {
    id: "chatcmpl_1",
    object: "chat.completion.chunk",
    created: 0,
    model: "gpt-6.2-sol",
    choices: [{ index: 0, delta, finish_reason: null }],
    ...extra,
  };
}

const openaiChunks: OpenAIChunk[] = [
  openaiChunk({ role: "assistant", content: "" }),
  openaiChunk({ content: "Hel" }),
  openaiChunk({ content: "lo, " }),
  openaiChunk({ content: "world" }),
  {
    ...openaiChunk({}),
    choices: [{ index: 0, delta: {}, finish_reason: "stop" }],
  },
  {
    ...openaiChunk({}),
    choices: [],
    usage: { prompt_tokens: 25, completion_tokens: 42, total_tokens: 67 },
  },
];

describe.each([
  {
    name: "anthropic",
    make: (f: typeof globalThis.fetch) => anthropic({ apiKey: "k", fetch: f }),
    sse: () => anthropicSse(anthropicEvents),
    path: "/v1/messages",
    defaultModel: "claude-sonnet-5-5",
    otherModel: "claude-haiku-5-5",
    lengthField: "max_tokens",
  },
  {
    name: "openai",
    make: (f: typeof globalThis.fetch) => openai({ apiKey: "k", fetch: f }),
    sse: () => openaiSse(openaiChunks),
    path: "/chat/completions",
    defaultModel: "gpt-6.2-sol",
    otherModel: "gpt-6-luna",
    lengthField: "max_completion_tokens",
  },
])("$name", ({ make, sse, path, defaultModel, otherModel, lengthField }) => {
  it("streams text deltas in order and reports usage from the final event", async () => {
    const { fetch } = fakeFetch([sse()]);
    const seen: string[] = [];
    const used = await make(fetch).stream({ prompt: "hi" }, (t) =>
      seen.push(t),
    );
    expect(seen).toEqual(["Hel", "lo, ", "world"]);
    expect(used).toEqual({ input: 25, output: 42 });
  });

  it("sends the model, prompt, system text and stream flag", async () => {
    const { fetch, calls } = fakeFetch([sse()]);
    await make(fetch).stream(
      { prompt: "hi", system: "be brief", model: otherModel, maxTokens: 99 },
      () => {},
    );
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toContain(path);
    const { body } = calls[0];
    expect(body.model).toBe(otherModel);
    expect(body.stream).toBe(true);
    expect(body[lengthField]).toBe(99);
    expect(JSON.stringify(body.messages)).toContain("hi");
    expect(JSON.stringify(body)).toContain("be brief");
  });

  it("uses the default model when none is given", async () => {
    const { fetch, calls } = fakeFetch([sse()]);
    await make(fetch).stream({ prompt: "hi" }, () => {});
    expect(calls[0].body.model).toBe(defaultModel);
  });

  it("retries a rate limit and a server error before succeeding", async () => {
    const { fetch, calls } = fakeFetch([429, 500, sse()]);
    const seen: string[] = [];
    await make(fetch).stream({ prompt: "hi" }, (t) => seen.push(t));
    expect(calls).toHaveLength(3);
    expect(seen.join("")).toBe("Hello, world");
  });

  it("gives up after three retries", async () => {
    const { fetch, calls } = fakeFetch([500]);
    await expect(
      make(fetch).stream({ prompt: "hi" }, () => {}),
    ).rejects.toThrow();
    expect(calls).toHaveLength(4);
  });
});

describe("openai request", () => {
  it("asks for usage on the stream", async () => {
    const { fetch, calls } = fakeFetch([openaiSse(openaiChunks)]);
    await openai({ apiKey: "k", fetch }).stream({ prompt: "hi" }, () => {});
    expect(calls[0].body.stream_options).toEqual({ include_usage: true });
  });
});

describe("anthropic request", () => {
  it("sends system text as the system field", async () => {
    const { fetch, calls } = fakeFetch([anthropicSse(anthropicEvents)]);
    await anthropic({ apiKey: "k", fetch }).stream(
      { prompt: "hi", system: "be brief" },
      () => {},
    );
    expect(calls[0].body.system).toBe("be brief");
    expect(calls[0].body.messages).toEqual([{ role: "user", content: "hi" }]);
  });
});

describe("models", () => {
  const providers: Provider[] = [
    anthropic({ apiKey: "k" }),
    openai({ apiKey: "k" }),
  ];

  it.each(providers.map((p) => [p.name, p] as const))(
    "%s defaults to its first model and rejects unknown ids",
    (_, provider) => {
      expect(resolveModel(provider)).toBe(provider.models[0]);
      expect(() => resolveModel(provider, "nope")).toThrow(/no model/);
    },
  );

  it("prices tokens per million", () => {
    expect(
      cost(
        { id: "m", inputPerMillion: 2, outputPerMillion: 10 },
        { input: 500_000, output: 100_000 },
      ),
    ).toBe(2);
  });
});
