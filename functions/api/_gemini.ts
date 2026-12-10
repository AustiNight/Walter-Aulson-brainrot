// Shared helpers for the Gemini proxy. The key lives only in the Pages secret GEMINI_API_KEY.
export interface Env {
  GEMINI_API_KEY: string;
}

export const STORY_MODEL = 'gemini-3.6-flash';
export const IMAGE_MODEL = 'gemini-3.1-flash-lite-image';

export const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
  });

export async function callGemini(env: Env, model: string, payload: unknown): Promise<{ status: number; body: any }> {
  if (!env.GEMINI_API_KEY) {
    return { status: 500, body: { error: 'Server is missing GEMINI_API_KEY' } };
  }
  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': env.GEMINI_API_KEY },
    body: JSON.stringify(payload),
  });
  const text = await res.text();
  let body: any;
  try {
    body = JSON.parse(text);
  } catch {
    body = { error: text };
  }
  return { status: res.status, body };
}

export const upstreamError = (status: number, body: any): Response =>
  json({ error: `${status} ${body?.error?.status || ''} ${body?.error?.message || body?.error || 'upstream error'}`.trim() }, status);
