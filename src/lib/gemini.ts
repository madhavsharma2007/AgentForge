import { GoogleGenerativeAI, type EmbedContentRequest } from "@google/generative-ai";
import { ConfigError, HttpError } from "./config";

export const EMBEDDING_DIMENSIONS = 768;

const DEFAULT_FALLBACK_CHAT_MODELS = [
  "gemini-3.5-flash",
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
];

function getGeminiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new ConfigError("Google Gemini API", ["GEMINI_API_KEY"]);
  }
  return new GoogleGenerativeAI(apiKey);
}

export function getChatModelName(): string {
  return process.env.GEMINI_CHAT_MODEL?.trim() || "gemini-3.8-flash";
}

export function getChatModelCandidates(): string[] {
  const primary = getChatModelName();
  const envFallbacks = (process.env.GEMINI_FALLBACK_MODELS || "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  const fallbacks =
    envFallbacks.length > 0 ? envFallbacks : DEFAULT_FALLBACK_CHAT_MODELS;
  return Array.from(new Set([primary, ...fallbacks]));
}

export function getEmbeddingModelName(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
}

function getErrorStatus(err: unknown): number | undefined {
  const status = (err as { status?: number })?.status;
  if (typeof status === "number") return status;
  const msg = err instanceof Error ? err.message : String(err);
  const match = msg.match(/\[(\d{3})\s*[^\]]*\]/);
  return match ? Number(match[1]) : undefined;
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 429 || status === 500 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return (
    msg.includes("high demand") ||
    msg.includes("overloaded") ||
    msg.includes("unavailable") ||
    msg.includes("resource_exhausted") ||
    msg.includes("rate limit") ||
    msg.includes("try again later")
  );
}

function isModelNotFoundError(err: unknown): boolean {
  const status = getErrorStatus(err);
  if (status === 404) return true;
  const msg = (err instanceof Error ? err.message : String(err)).toLowerCase();
  return msg.includes("no longer available") || msg.includes("not found");
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeVector(values: number[]): number[] {
  const norm = Math.sqrt(values.reduce((sum, v) => sum + v * v, 0));
  return norm > 0 ? values.map((v) => v / norm) : values;
}

export async function embedText(text: string): Promise<number[]> {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({ model: getEmbeddingModelName() });
  const request: EmbedContentRequest & { outputDimensionality: number } = {
    content: { role: "user", parts: [{ text: text.slice(0, 8000) }] },
    outputDimensionality: EMBEDDING_DIMENSIONS,
  };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const result = await model.embedContent(request);
      const values = result.embedding?.values;
      if (!values || values.length === 0) {
        throw new Error("Gemini returned an empty embedding vector.");
      }
      return normalizeVector(values);
    } catch (err) {
      lastErr = err;
      if (attempt === 0 && isRetryableGeminiError(err)) {
        await sleep(500);
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

export async function embedBatch(texts: string[]): Promise<number[][]> {
  const results: number[][] = [];
  for (const text of texts) {
    const vec = await embedText(text);
    results.push(vec);
  }
  return results;
}

export interface ChatTurn {
  role: "user" | "model";
  content: string;
}

async function withChatModelFallback<T>(
  run: (modelName: string) => Promise<T>
): Promise<T> {
  const candidates = getChatModelCandidates();
  let lastErr: unknown;
  let sawRetryable = false;

  for (let i = 0; i < candidates.length; i++) {
    const modelName = candidates[i];
    const isFallback = i > 0;
    try {
      return await run(modelName);
    } catch (err) {
      lastErr = err;
      const retryable = isRetryableGeminiError(err);
      const notFound = isModelNotFoundError(err);

      if (retryable) {
        sawRetryable = true;
      }

      const canContinue =
        i < candidates.length - 1 && (retryable || (isFallback && notFound));

      if (!canContinue) {
        if (sawRetryable && retryable) {
          throw new HttpError(
            503,
            "Gemini is currently experiencing high demand across fallback models. Please try again in a few seconds."
          );
        }
        throw err;
      }

      console.warn(
        `[Gemini] Model "${modelName}" failed (${retryable ? "high demand/rate limit" : "unavailable"}), falling back to "${candidates[i + 1]}".`
      );
      if (retryable) {
        await sleep(300 * (i + 1));
      }
    }
  }

  if (sawRetryable) {
    throw new HttpError(
      503,
      "Gemini is currently experiencing high demand across fallback models. Please try again in a few seconds."
    );
  }
  throw lastErr;
}

export async function generateChatResponse(opts: {
  systemInstruction: string;
  history: ChatTurn[];
  userMessage: string;
  temperature?: number;
  jsonMode?: boolean;
}): Promise<string> {
  const client = getGeminiClient();
  return withChatModelFallback(async (modelName) => {
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: opts.systemInstruction,
      generationConfig: {
        temperature: opts.temperature ?? 0.4,
        ...(opts.jsonMode ? { responseMimeType: "application/json" } : {}),
      },
    });

    const chat = model.startChat({
      history: opts.history.map((h) => ({
        role: h.role,
        parts: [{ text: h.content }],
      })),
    });

    const res = await chat.sendMessage(opts.userMessage);
    return res.response.text();
  });
}

export async function streamChatResponse(opts: {
  systemInstruction: string;
  history: ChatTurn[];
  userMessage: string;
  temperature?: number;
}): Promise<AsyncIterable<string>> {
  const client = getGeminiClient();
  const result = await withChatModelFallback(async (modelName) => {
    const model = client.getGenerativeModel({
      model: modelName,
      systemInstruction: opts.systemInstruction,
      generationConfig: {
        temperature: opts.temperature ?? 0.35,
      },
    });

    const chat = model.startChat({
      history: opts.history.map((h) => ({
        role: h.role,
        parts: [{ text: h.content }],
      })),
    });

    return chat.sendMessageStream(opts.userMessage);
  });

  async function* gen() {
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) yield text;
    }
  }

  return gen();
}
