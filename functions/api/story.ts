import { Env, STORY_MODEL, callGemini, json, upstreamError } from './_gemini';

// Builds the story prompt server-side; the browser only sends the Mad Libs answers.
export const onRequestPost: PagesFunction<Env> = async ({ request, env }) => {
  let inputs: Record<string, unknown>;
  try {
    inputs = ((await request.json()) as any)?.inputs;
  } catch {
    return json({ error: 'Invalid JSON' }, 400);
  }
  if (!inputs || typeof inputs !== 'object' || Array.isArray(inputs)) {
    return json({ error: 'inputs must be an object of strings' }, 400);
  }
  const inputsString = Object.entries(inputs)
    .map(([k, v]) => `${String(k)}: ${String(v)}`)
    .join(', ');

  const prompt = `You are a Master of "Italian Brainrot" Hyperrealism. Create a 6-panel sequential comic book script for a child named Walter.
    
    STRICT RULES:
    1. LANGUAGE: Use ENGLISH for everything. 
    2. NAMES: Italianize names of people/creatures by adding suffixes like -ini, -ello, -ona, or -etto.
    3. HYBRIDS: Every creature must be a hybrid of an animal and an object.
    4. STORYTELLING: Create a coherent sequential story for Walter.
    5. VISUAL STYLE: Square panels (1:1). Art style: "Hyperrealism" - cinematic photography, 8k, realistic materials.
    6. SAFETY & CLOTHING: PG ONLY. All characters MUST be described as wearing modest, fully-covering, conservative clothing. Absolutely no shirtless characters or suggestive attire.
    
    USER INPUTS: ${inputsString}.`;

  const { status, body } = await callGemini(env, STORY_MODEL, {
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          fullScript: { type: 'STRING' },
          panels: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                title: { type: 'STRING' },
                visualDescription: { type: 'STRING' },
                caption: { type: 'STRING' },
              },
              required: ['title', 'visualDescription', 'caption'],
            },
          },
        },
        required: ['fullScript', 'panels'],
      },
    },
  });
  if (status !== 200) return upstreamError(status, body);

  const parts = body?.candidates?.[0]?.content?.parts || [];
  const text = parts.filter((p: any) => typeof p.text === 'string' && !p.thought).map((p: any) => p.text).join('');
  if (!text) return json({ error: 'No script generated' }, 502);
  try {
    return json(JSON.parse(text.trim()));
  } catch {
    return json({ error: 'Script was not valid JSON' }, 502);
  }
};
