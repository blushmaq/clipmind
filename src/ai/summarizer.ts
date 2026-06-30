// AI service — supports Groq and Gemini APIs
// User brings their own API key (BYOK model — zero AI cost for us)

export type AIProvider = 'groq' | 'gemini';

export interface AISummaryResult {
  summary: string[];   // 3 bullet points
  tags: string[];      // 3-5 auto-generated tags
}

interface AIConfig {
  provider: AIProvider;
  apiKey: string;
}

// Default models per provider
const MODELS: Record<AIProvider, string> = {
  groq: 'llama-3.3-70b-versatile',
  gemini: 'gemini-2.0-flash',
};

// Get stored AI config from chrome.storage
export async function getAIConfig(): Promise<AIConfig | null> {
  const result = await chrome.storage.sync.get(['ai_provider', 'ai_api_key']);
  const provider = result.ai_provider as AIProvider | undefined;
  const apiKey = result.ai_api_key as string | undefined;
  if (!provider || !apiKey) return null;
  return { provider, apiKey };
}

export async function setAIConfig(config: AIConfig): Promise<void> {
  await chrome.storage.sync.set({
    ai_provider: config.provider,
    ai_api_key: config.apiKey,
  });
}

// Generate summary + tags using Groq
async function summarizeWithGroq(apiKey: string, text: string, title: string): Promise<AISummaryResult> {
  const model = MODELS.groq;
  const prompt = `You are a concise summarizer. Summarize the following web page content in exactly 3 bullet points. Then suggest 3-5 relevant tags.

Title: ${title}

Content (truncated):
${text.slice(0, 8000)}

Respond in this exact JSON format:
{"summary": ["bullet 1", "bullet 2", "bullet 3"], "tags": ["tag1", "tag2", "tag3"]}`;

  const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 500,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Groq API error: ${res.status} ${err}`);
  }

  const data = await res.json();
  const content = data.choices?.[0]?.message?.content || '';

  // Parse JSON from response (handle markdown code fences)
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON in AI response');
  return JSON.parse(jsonMatch[0]);
}

// Generate summary + tags using Google Gemini
async function summarizeWithGemini(apiKey: string, text: string, title: string): Promise<AISummaryResult> {
  const model = MODELS.gemini;
  const prompt = `You are a concise summarizer. Summarize the following web page content in exactly 3 bullet points. Then suggest 3-5 relevant tags.

Title: ${title}

Content (truncated):
${text.slice(0, 8000)}

Respond in this exact JSON format:
{"summary": ["bullet 1", "bullet 2", "bullet 3"], "tags": ["tag1", "tag2", "tag3"]}`;

  const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.3, maxOutputTokens: 500 },
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Gemini API error: ${res.status} ${err}`);
  }

  const data = await res.json();
  const content = data.candidates?.[0]?.content?.parts?.[0]?.text || '';

  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('No JSON in AI response');
  return JSON.parse(jsonMatch[0]);
}

// Main entry point — generate summary + tags for page content
export async function summarizeContent(
  text: string,
  title: string,
  config: AIConfig
): Promise<AISummaryResult> {
  if (config.provider === 'groq') {
    return summarizeWithGroq(config.apiKey, text, title);
  } else {
    return summarizeWithGemini(config.apiKey, text, title);
  }
}

// Test API key validity
export async function testAPIKey(config: AIConfig): Promise<boolean> {
  try {
    const result = await summarizeContent('This is a test.', 'Test', config);
    return result.summary.length > 0;
  } catch {
    return false;
  }
}
