import { Env, IMAGE_MODEL, callGemini, json, upstreamError } from './_gemini';

// Builds the image prompt server-side; the browser only sends the panel's visual description.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let description: unknown;
  try {
    description = ((await request.json()) as any)?.description;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (typeof description !== 'string' || !description.trim()) {
    return json({ error: 'description must be a non-empty string' }, 400);
  }

  const { status, body } = await callGemini(env, IMAGE_MODEL, {
    contents: [
      {
        role: 'user',
        parts: [
          {
            text: `Hyperrealism masterpiece, cinematic 8k photography, ultra-detailed photographic textures, realistic materials, Italian Brainrot aesthetic, hybrid animal-object creatures, square aspect ratio, no text. CONSERVATIVE MODEST CLOTHING, FULLY CLOTHED, ABSOLUTELY NO NUDITY, NO BARE CHESTS, KID-SAFE FAMILY FRIENDLY ILLUSTRATION. Subject: ${description}`,
          },
        ],
      },
    ],
    generationConfig: { imageConfig: { aspectRatio: '1:1' } },
  });
  if (status !== 200) return upstreamError(status, body);

  for (const part of body?.candidates?.[0]?.content?.parts || []) {
    const inline = part.inlineData || part.inline_data;
    if (inline?.data) {
      return json({ image: `data:${inline.mimeType || inline.mime_type};base64,${inline.data}` });
    }
  }
  return json({ error: 'Image generation failed' }, 502);
};
