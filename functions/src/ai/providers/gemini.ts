/**
 * Google Gemini API (generateContent) adapter.
 *
 * Not yet exercised against the live API (no key in this project). The
 * mocked tests in ai/__tests__/providers.test.ts pin the request and response
 * shapes; run the opt-in live check before routing real traffic here.
 */

import type { AiProvider, ProviderCall, ProviderResult } from '../types';
import { asRecord, count, postJson, systemAsText } from './http';

export const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta';

export function buildGeminiBody(c: Pick<ProviderCall, 'request'>): string {
  const { request } = c;
  return JSON.stringify({
    systemInstruction: { parts: [{ text: systemAsText(request.system) }] },
    contents: request.messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    generationConfig: {
      responseMimeType: 'application/json',
      responseJsonSchema: request.schema,
      maxOutputTokens: request.maxTokens,
    },
  });
}

export const geminiProvider: AiProvider = {
  kind: 'gemini',
  async call(c: ProviderCall): Promise<ProviderResult> {
    if (c.apiKey === null) {
      return { ok: false, kind: 'not_configured', detail: 'GEMINI_API_KEY not bound' };
    }
    const url = `${GEMINI_BASE_URL}/models/${encodeURIComponent(c.spec.model)}:generateContent`;
    const res = await postJson(
      c.fetchImpl,
      url,
      { 'content-type': 'application/json', 'x-goog-api-key': c.apiKey },
      buildGeminiBody(c),
      c.signal,
    );
    if (!res.ok) {
      return res.result;
    }

    const json = asRecord(res.json);
    const candidate = asRecord(Array.isArray(json.candidates) ? json.candidates[0] : undefined);
    const parts = Array.isArray(asRecord(candidate.content).parts)
      ? (asRecord(candidate.content).parts as unknown[])
      : [];
    const text = parts
      .map(asRecord)
      .filter(p => p.thought !== true && typeof p.text === 'string')
      .map(p => p.text as string)
      .join('');
    const u = asRecord(json.usageMetadata);
    const cached = count(u.cachedContentTokenCount);
    return {
      ok: true,
      text,
      stopReason: typeof candidate.finishReason === 'string' ? candidate.finishReason : null,
      usage: {
        inputTokens: Math.max(0, count(u.promptTokenCount) - cached),
        // Thinking tokens are billed as output.
        outputTokens: count(u.candidatesTokenCount) + count(u.thoughtsTokenCount),
        cacheReadTokens: cached,
        cacheWriteTokens: 0,
      },
    };
  },
};
