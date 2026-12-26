import { GoogleGenerativeAI, type EmbedContentRequest } from "@google/generative-ai";
import { ConfigError } from "./config";

export const EMBEDDING_DIMENSIONS = 768;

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

export function getEmbeddingModelName(): string {
  return process.env.GEMINI_EMBEDDING_MODEL?.trim() || "gemini-embedding-001";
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
  const result = await model.embedContent(request);
  const values = result.embedding?.values;
  if (!values || values.length === 0) {
    throw new Error("Gemini returned an empty embedding vector.");
  }
  return normalizeVector(values);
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

export async function generateChatResponse(opts: {
  systemInstruction: string;
  history: ChatTurn[];
  userMessage: string;
  temperature?: number;
  jsonMode?: boolean;
}): Promise<string> {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({
    model: getChatModelName(),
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
}

export async function streamChatResponse(opts: {
  systemInstruction: string;
  history: ChatTurn[];
  userMessage: string;
  temperature?: number;
}): Promise<AsyncIterable<string>> {
  const client = getGeminiClient();
  const model = client.getGenerativeModel({
    model: getChatModelName(),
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

  const result = await chat.sendMessageStream(opts.userMessage);

  async function* gen() {
    for await (const chunk of result.stream) {
      const text = chunk.text();
      if (text) yield text;
    }
  }

  return gen();
}
