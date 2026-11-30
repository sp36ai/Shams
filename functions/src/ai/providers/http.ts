/**
 * Shared HTTP plumbing for provider adapters. Never throws.
 */

import type { ProviderResult } from '../types';

export type JsonResponse =
  | { readonly ok: true; readonly json: unknown }
  | { readonly ok: false; readonly result: ProviderResult };

/** Body excerpt kept on an HTTP failure — matches the composers' former 300 chars. */
const BODY_EXCERPT_CHARS = 300;

export async function postJson(
  fetchImpl: typeof fetch,
  url: string,
  headers: Record<string, string>,
  body: string,
  signal: AbortSignal,
): Promise<JsonResponse> {
  let res: Response;
  try {
    res = await fetchImpl(url, { method: 'POST', headers, body, signal });
  } catch (err) {
    // The orchestrator reclassifies this as `timeout` when its own timer fired.
    return { ok: false, result: { ok: false, kind: 'network', detail: String(err) } };
  }

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    return {
      ok: false,
      result: {
        ok: false,
        kind: 'http',
        status: res.status,
        detail: text.slice(0, BODY_EXCERPT_CHARS),
      },
    };
  }

  try {
    const json: unknown = await res.json();
    return { ok: true, json };
  } catch (err) {
    return { ok: false, result: { ok: false, kind: 'malformed', detail: String(err) } };
  }
}

/** A finite, non-negative number from an unknown field, else 0. */
export function count(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

export function asRecord(v: unknown): Record<string, unknown> {
  return v !== null && typeof v === 'object' ? (v as Record<string, unknown>) : {};
}

export function systemAsText(system: string | readonly string[]): string {
  return typeof system === 'string' ? system : system.join('\n\n');
}
