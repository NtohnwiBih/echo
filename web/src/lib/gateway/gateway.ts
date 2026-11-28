import { z } from "zod";
import type {
  CallLogger,
  CallRecord,
  ChatMessage,
  GatewayConfig,
  ModelProvider,
  ModelTask,
  Usage,
} from "./types";

type Deps = {
  provider: ModelProvider;
  log: CallLogger;
  config: GatewayConfig;
};

export type GenerateInput = {
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  maxTokens?: number;
  seed?: number;
  signal?: AbortSignal;
  messageId?: string;
  context?: { promptHash?: string; characterVersion?: number };
};

export type ExtractInput<T> = {
  schema: z.ZodType<T>;
  messages: ChatMessage[];
  model?: string;
  temperature?: number;
  seed?: number;
  /** How many more tries after the first. */
  retries?: number;
  signal?: AbortSignal;
};

export class ExtractError extends Error {
  attempts: number;
  constructor(message: string, attempts: number) {
    super(message);
    this.name = "ExtractError";
    this.attempts = attempts;
  }
}

export function createGateway({ provider, log, config }: Deps) {
  // Logging must never break a model call, so failures here are swallowed.
  async function safeLog(record: CallRecord) {
    try {
      await log(record);
    } catch (e) {
      console.error("gateway: failed to log model call", e);
    }
  }

  // Runs one model call, times it, and records the outcome either way.
  async function track<T>(
    task: ModelTask,
    model: string,
    run: () => Promise<{ value: T; usage?: Usage }>,
  ): Promise<T> {
    const start = performance.now();
    try {
      const { value, usage } = await run();
      await safeLog({
        task,
        model,
        ...usage,
        totalMs: Math.round(performance.now() - start),
      });
      return value;
    } catch (e) {
      await safeLog({
        task,
        model,
        totalMs: Math.round(performance.now() - start),
        error: e instanceof Error ? e.message : String(e),
      });
      throw e;
    }
  }

  return {
    /** Embed a search query. Applies the model's query prefix. */
    async embedQuery(text: string): Promise<number[]> {
      const model = config.models.embed;
      return track("embed", model, async () => {
        const r = await provider.embed({
          model,
          texts: [config.embedQueryPrefix + text],
        });
        return { value: r.vectors[0], usage: r.usage };
      });
    },

    /** Embed memories to store. No prefix. */
    async embedDocuments(texts: string[]): Promise<number[][]> {
      const model = config.models.embed;
      return track("embed", model, async () => {
        const r = await provider.embed({ model, texts });
        return { value: r.vectors, usage: r.usage };
      });
    },

    /**
     * Streams a reply as text pieces. Records time to first token,
     * total time and token counts in one log row, even if the stream
     * fails or the caller stops reading early.
     */
    async *generate(input: GenerateInput): AsyncGenerator<string, void, void> {
      const model = input.model ?? config.models.chat;
      const temperature = input.temperature ?? config.chat.temperature;
      const start = performance.now();
      let firstTokenMs: number | undefined;
      let usage: Usage = {};
      let error: string | undefined;
      let pieces = 0;
      let sawDone = false;

      try {
        for await (const chunk of provider.chatStream({
          model,
          messages: input.messages,
          temperature,
          maxTokens: input.maxTokens ?? config.chat.maxTokens,
          seed: input.seed,
          signal: input.signal,
        })) {
          if (chunk.type === "delta") {
            pieces++;
            if (firstTokenMs === undefined && chunk.text) {
              firstTokenMs = Math.round(performance.now() - start);
            }
            yield chunk.text;
          } else {
            usage = chunk.usage;
            sawDone = true;
          }
        }
      } catch (e) {
        error = e instanceof Error ? e.message : String(e);
        throw e;
      } finally {
        // If we stopped reading before Ollama's final message, we never got token
        // counts. The number of pieces streamed is a fair estimate of reply length.
        const stoppedEarly = !sawDone && !error;
        await safeLog({
          task: "chat",
          model,
          ...usage,
          completionTokens: usage.completionTokens ?? (stoppedEarly ? pieces : undefined),
          firstTokenMs,
          totalMs: Math.round(performance.now() - start),
          error,
          messageId: input.messageId,
          temperature,
          promptHash: input.context?.promptHash,
          characterVersion: input.context?.characterVersion,
          stoppedEarly,
        });
      }
    },

    /**
     * Asks for JSON that fits a schema. The reply is checked with Zod, and if it
     * does not fit, the model is told what was wrong and tries again.
     */
    async extractJSON<T>(input: ExtractInput<T>): Promise<T> {
      const model = input.model ?? config.models.extract;
      const temperature = input.temperature ?? 0;
      const format = z.toJSONSchema(input.schema) as Record<string, unknown>;
      const attempts = 1 + (input.retries ?? 1);
      let messages = input.messages;
      let problem = "";

      for (let attempt = 1; attempt <= attempts; attempt++) {
        const start = performance.now();
        let text = "";
        let usage: Usage = {};

        try {
          const result = await provider.chatJSON({
            model,
            messages,
            format,
            temperature,
            seed: input.seed,
            signal: input.signal,
          });
          text = result.text;
          usage = result.usage;
        } catch (e) {
          await safeLog({
            task: "extract",
            model,
            temperature,
            totalMs: Math.round(performance.now() - start),
            error: e instanceof Error ? e.message : String(e),
          });
          throw e;
        }

        let parsed: unknown;
        problem = "";
        try {
          parsed = JSON.parse(text);
        } catch {
          problem = "the reply was not valid JSON";
        }

        if (!problem) {
          const checked = input.schema.safeParse(parsed);
          if (checked.success) {
            await safeLog({
              task: "extract",
              model,
              temperature,
              ...usage,
              totalMs: Math.round(performance.now() - start),
            });
            return checked.data;
          }
          problem = checked.error.issues
            .map((issue) => `${issue.path.join(".") || "value"}: ${issue.message}`)
            .join("; ");
        }

        await safeLog({
          task: "extract",
          model,
          temperature,
          ...usage,
          totalMs: Math.round(performance.now() - start),
          error: `invalid output (attempt ${attempt}): ${problem}`,
        });

        // Show the model its own bad reply and what was wrong with it.
        messages = [
          ...input.messages,
          { role: "assistant", content: text },
          {
            role: "user",
            content: `That reply did not match the required format: ${problem}. Reply again with only JSON that matches the schema.`,
          },
        ];
      }

      throw new ExtractError(`no valid JSON after ${attempts} attempts: ${problem}`, attempts);
    },
  };
}

export type Gateway = ReturnType<typeof createGateway>;
