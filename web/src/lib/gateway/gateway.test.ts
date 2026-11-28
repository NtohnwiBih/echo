import { z } from "zod";
import { describe, it, expect, vi } from "vitest";
import { createGateway, ExtractError } from "./gateway";
import type {
  CallRecord,
  ChatChunk,
  ChatRequest,
  GatewayConfig,
  JsonRequest,
  ModelProvider,
} from "./types";

const config: GatewayConfig = {
  models: { chat: "chat-model", extract: "extract-model", embed: "embed-model" },
  embedQueryPrefix: "QUERY: ",
  chat: { temperature: 0.5, maxTokens: 100 },
};

function makeProvider(overrides: Partial<ModelProvider> = {}) {
  const embedInputs: string[][] = [];
  const chatRequests: ChatRequest[] = [];
  const provider: ModelProvider = {
    async embed({ texts }) {
      embedInputs.push(texts);
      return {
        vectors: texts.map((t) => [t.length]),
        usage: { promptTokens: 7 },
      };
    },
    async *chatStream(req): AsyncGenerator<ChatChunk> {
      chatRequests.push(req);
      yield { type: "delta", text: "Hel" };
      yield { type: "delta", text: "lo" };
      yield { type: "done", usage: { promptTokens: 12, completionTokens: 2 } };
    },
    async chatJSON() {
      return {
        text: "",
        usage: {},
      };
    },
    ...overrides,
  };
  return { provider, embedInputs, chatRequests };
}

function setup(overrides?: Partial<ModelProvider>) {
  const made = makeProvider(overrides);
  const records: CallRecord[] = [];
  const gateway = createGateway({
    provider: made.provider,
    log: (r) => void records.push(r),
    config,
  });
  return { gateway, records, ...made };
}

function jsonProvider(outputs: string[]) {
  const requests: JsonRequest[] = [];
  const provider: ModelProvider = {
    ...makeProvider().provider,
    async chatJSON(request) {
      requests.push(request);
      return { text: outputs.shift() ?? "", usage: { promptTokens: 5, completionTokens: 3 } };
    },
  };
  return { provider, requests };
}

async function collect(stream: AsyncIterable<string>) {
  let out = "";
  for await (const piece of stream) out += piece;
  return out;
}

describe("gateway.embed", () => {
  it("prefixes queries but not documents", async () => {
    const { gateway, embedInputs } = setup();
    await gateway.embedQuery("hello");
    await gateway.embedDocuments(["a", "b"]);
    expect(embedInputs[0]).toEqual(["QUERY: hello"]);
    expect(embedInputs[1]).toEqual(["a", "b"]);
  });

  it("logs one record per call, with model and token usage", async () => {
    const { gateway, records } = setup();
    await gateway.embedQuery("hello");
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      task: "embed",
      model: "embed-model",
      promptTokens: 7,
    });
    expect(records[0].totalMs).toBeGreaterThanOrEqual(0);
    expect(records[0].error).toBeUndefined();
  });

  it("logs the error and rethrows when the provider fails", async () => {
    const { gateway, records } = setup({
      embed: async () => {
        throw new Error("boom");
      },
    });
    await expect(gateway.embedQuery("x")).rejects.toThrow("boom");
    expect(records[0].error).toBe("boom");
  });

  it("still returns the result when logging itself fails", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const gateway = createGateway({
      provider: makeProvider().provider,
      log: () => {
        throw new Error("db down");
      },
      config,
    });
    await expect(gateway.embedQuery("x")).resolves.toEqual([
      (config.embedQueryPrefix + "x").length,
    ]);
    spy.mockRestore();
  });
});

describe("gateway.generate", () => {
  const messages = [{ role: "user" as const, content: "hi" }];

  it("yields the text pieces in order", async () => {
    const { gateway } = setup();
    expect(await collect(gateway.generate({ messages }))).toBe("Hello");
  });

  it("logs one chat record with usage and time to first token", async () => {
    const { gateway, records } = setup();
    await collect(gateway.generate({ messages }));
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({
      task: "chat",
      model: "chat-model",
      promptTokens: 12,
      completionTokens: 2,
    });
    expect(records[0].firstTokenMs).toBeGreaterThanOrEqual(0);
    expect(records[0].error).toBeUndefined();
  });

  it("applies the configured reply cap and temperature by default", async () => {
    const { gateway, chatRequests } = setup();
    await collect(gateway.generate({ messages }));
    expect(chatRequests[0]).toMatchObject({ maxTokens: 100, temperature: 0.5 });
  });

  it("lets the caller override model, temperature and seed", async () => {
    const { gateway, chatRequests } = setup();
    await collect(gateway.generate({ messages, model: "m2", temperature: 0, seed: 1 }));
    expect(chatRequests[0]).toMatchObject({
      model: "m2",
      temperature: 0,
      seed: 1,
    });
  });

  it("logs the error, keeps partial timing, and rethrows if the stream fails", async () => {
    const { gateway, records } = setup({
      async *chatStream(): AsyncGenerator<ChatChunk> {
        yield { type: "delta", text: "partial" };
        throw new Error("boom");
      },
    });
    await expect(collect(gateway.generate({ messages }))).rejects.toThrow("boom");
    expect(records).toHaveLength(1);
    expect(records[0].error).toBe("boom");
    expect(records[0].firstTokenMs).toBeGreaterThanOrEqual(0);
  });

  it("logs exactly once when the caller stops reading early", async () => {
    const { gateway, records } = setup();
    for await (const piece of gateway.generate({ messages })) {
      void piece;
      break;
    }
    expect(records).toHaveLength(1);
    expect(records[0].error).toBeUndefined();
  });

  it("records the temperature, prompt hash and character version", async () => {
    const { gateway, records } = setup();
    await collect(
      gateway.generate({ messages, context: { promptHash: "abc12345", characterVersion: 7 } }),
    );
    expect(records[0]).toMatchObject({
      temperature: 0.5,
      promptHash: "abc12345",
      characterVersion: 7,
      stoppedEarly: false,
    });
  });

  it("marks a reply the caller stopped reading, with an estimated length", async () => {
    const { gateway, records } = setup();
    for await (const piece of gateway.generate({ messages })) {
      void piece;
      break;
    }
    expect(records[0]).toMatchObject({ stoppedEarly: true, completionTokens: 1 });
  });
});

describe("gateway.extractJSON", () => {
  const schema = z.object({ items: z.array(z.string()) });
  const messages = [{ role: "user" as const, content: "List things" }];

  function setup(outputs: string[]) {
    const { provider, requests } = jsonProvider(outputs);
    const records: CallRecord[] = [];
    const gateway = createGateway({ provider, log: (r) => void records.push(r), config });
    return { gateway, requests, records };
  }

  it("returns the parsed value when the reply is valid", async () => {
    const { gateway } = setup(['{"items":["a","b"]}']);
    expect(await gateway.extractJSON({ schema, messages })).toEqual({ items: ["a", "b"] });
  });

  it("sends the schema to the model, with the extraction model and temperature zero", async () => {
    const { gateway, requests } = setup(['{"items":[]}']);
    await gateway.extractJSON({ schema, messages });
    expect(requests[0].format).toHaveProperty("properties");
    expect(requests[0]).toMatchObject({ model: "extract-model", temperature: 0 });
  });

  it("retries once when the reply is not JSON, telling the model what was wrong", async () => {
    const { gateway, requests, records } = setup(["not json", '{"items":["a"]}']);
    expect(await gateway.extractJSON({ schema, messages })).toEqual({ items: ["a"] });
    expect(requests).toHaveLength(2);
    expect(requests[1].messages[requests[1].messages.length - 1].content).toContain(
      "not valid JSON",
    );
    expect(records).toHaveLength(2);
    expect(records[0].error).toContain("invalid output");
    expect(records[1].error).toBeUndefined();
  });

  it("retries when the JSON does not fit the schema", async () => {
    const { gateway, requests } = setup(['{"items":"a"}', '{"items":["a"]}']);
    await gateway.extractJSON({ schema, messages });
    expect(requests[1].messages[requests[1].messages.length - 1].content).toContain("items");
  });

  it("gives up after the retries and says how many attempts it made", async () => {
    const { gateway, records } = setup(["x", "y"]);
    const failure = await gateway.extractJSON({ schema, messages }).catch((e: unknown) => e);
    expect(failure).toBeInstanceOf(ExtractError);
    expect((failure as ExtractError).attempts).toBe(2);
    expect(records).toHaveLength(2);
  });

  it("logs the error and rethrows when the model cannot be reached", async () => {
    const records: CallRecord[] = [];
    const gateway = createGateway({
      provider: {
        ...makeProvider().provider,
        chatJSON: async () => {
          throw new Error("offline");
        },
      },
      log: (r) => void records.push(r),
      config,
    });
    await expect(gateway.extractJSON({ schema, messages })).rejects.toThrow("offline");
    expect(records[0]).toMatchObject({ task: "extract", error: "offline" });
  });
});
