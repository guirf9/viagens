import type { SourceLink } from '../src/types/trip.js';
import { getEnv } from './env.js';

export function geminiConfigured(): boolean {
  return Boolean(getEnv('GEMINI_API_KEY'));
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/```(?:json)?/gi, '').trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start < 0 || end <= start) {
    throw new Error('Resposta do modelo sem JSON');
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

interface GeminiResponse {
  candidates?: Array<{
    content?: { parts?: Array<{ text?: string }> };
    groundingMetadata?: {
      groundingChunks?: Array<{ web?: { uri?: string; title?: string } }>;
    };
  }>;
  error?: { message?: string };
}

/**
 * Pergunta ao Gemini e devolve JSON.
 * Com `grounded=true` o modelo usa a Pesquisa Google (dados online reais) e devolve as fontes consultadas.
 */
export async function askGeminiJson<T>(
  prompt: string,
  grounded: boolean
): Promise<{ data: T; sources: SourceLink[] }> {
  const apiKey = getEnv('GEMINI_API_KEY');
  const model = getEnv('GEMINI_MODEL') || 'gemini-2.5-flash';
  if (!apiKey) throw new Error('GEMINI_API_KEY não configurada');

  const body: Record<string, unknown> = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: grounded
      ? { temperature: 0.2 }
      : { temperature: 0.3, responseMimeType: 'application/json' },
  };
  if (grounded) body.tools = [{ google_search: {} }];

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 120_000);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify(body),
        signal: controller.signal,
      }
    );
    const json = (await res.json()) as GeminiResponse;
    if (!res.ok) {
      throw new Error(json.error?.message || `Gemini respondeu HTTP ${res.status}`);
    }
    const candidate = json.candidates?.[0];
    const text = candidate?.content?.parts?.map((p) => p.text || '').join('') || '';
    if (!text) throw new Error('Resposta vazia do modelo');

    const seen = new Set<string>();
    const sources: SourceLink[] = [];
    for (const chunk of candidate?.groundingMetadata?.groundingChunks || []) {
      const url = chunk.web?.uri;
      if (url && !seen.has(url)) {
        seen.add(url);
        sources.push({ title: chunk.web?.title || url, url });
      }
    }

    return { data: extractJson(text) as T, sources: sources.slice(0, 8) };
  } finally {
    clearTimeout(timer);
  }
}
