
import { StoryResult } from './types';
import { PROFANITY_LIST } from './constants';

const sleep = (ms: number) => new Promise(res => setTimeout(res, ms));

async function callWithRetry<T>(fn: () => Promise<T>, retries = 3, delay = 2000): Promise<T> {
  try {
    return await fn();
  } catch (err: any) {
    const isRateLimit = err?.message?.includes('429') || err?.message?.includes('quota') || err?.status === 'RESOURCE_EXHAUSTED';
    if (isRateLimit && retries > 0) {
      console.warn(`Rate limit hit. Retrying in ${delay}ms... (${retries} retries left)`);
      await sleep(delay);
      return callWithRetry(fn, retries - 1, delay * 2);
    }
    throw err;
  }
}

export const moderateInput = (inputs: Record<string, string>): { isValid: boolean; errorField?: string } => {
  for (const [key, value] of Object.entries(inputs)) {
    const lowerValue = value.toLowerCase();
    if (PROFANITY_LIST.some(badWord => lowerValue.includes(badWord))) {
      return { isValid: false, errorField: key };
    }
  }
  return { isValid: true };
};

export const italianizeName = (name: string): string => {
  if (!name) return 'Bebbo';
  const suffixes = ['ini', 'ello', 'ona', 'etto', 'elli'];
  const suffix = suffixes[Math.floor(Math.random() * suffixes.length)];
  const base = name.replace(/[aeiou]+$/i, '');
  return base.charAt(0).toUpperCase() + base.slice(1).toLowerCase() + suffix;
};

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  const text = await res.text();
  let data: any;
  try {
    data = JSON.parse(text);
  } catch {
    // Not JSON: usually an Access sign-in page after the session expired.
    throw new Error(`${res.status} Unexpected response from ${url}; try reloading the page to sign in again.`);
  }
  if (!res.ok) throw new Error(data?.error || `${res.status} request failed`);
  return data as T;
}

// Prompts and the Gemini API key live server-side (Pages Functions in functions/api).
export const generateStoryContent = async (inputs: Record<string, string>): Promise<StoryResult> =>
  callWithRetry(() => postJson<StoryResult>('/api/story', { inputs }));

export const generatePanelImage = async (description: string): Promise<string> => {
  // Add a small delay before image generation to prevent hitting RPM limits
  await sleep(1500);
  const { image } = await callWithRetry(() => postJson<{ image: string }>('/api/image', { description }));
  return image;
};
