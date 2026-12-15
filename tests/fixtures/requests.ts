/**
 * Real provider request shapes, built and tested offline. No network here: the
 * mission forbids paid calls by default, so these builders are covered by unit
 * tests against the documented formats and are only sent when the owner has
 * supplied a key. Request shape errors are the most common BYOK failure, so each
 * provider gets its own builder rather than a shared "OpenAI-ish" one.
 */

export interface BuildChatRequest {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
}

export function buildOpenAiRequest(r: BuildChatRequest) {
  return {
    model: r.model,
    max_tokens: r.maxTokens,
    messages: [
      { role: 'system', content: r.system },
      { role: 'user', content: r.user },
    ],
  };
}

export function buildAnthropicRequest(r: BuildChatRequest) {
  return {
    model: r.model,
    max_tokens: r.maxTokens,
    system: r.system,
    messages: [{ role: 'user', content: r.user }],
  };
}

export function buildGeminiRequest(r: BuildChatRequest) {
  return {
    systemInstruction: { parts: [{ text: r.system }] },
    contents: [{ role: 'user', parts: [{ text: r.user }] }],
    generationConfig: { maxOutputTokens: r.maxTokens },
  };
}

export function buildOpenRouterRequest(r: BuildChatRequest) {
  return {
    model: r.model,
    max_tokens: r.maxTokens,
    messages: [
      { role: 'system', content: r.system },
      { role: 'user', content: r.user },
    ],
  };
}

export function providerEndpoint(
  id: 'openai' | 'anthropic' | 'gemini' | 'openrouter',
  model?: string,
): string {
  switch (id) {
    case 'openai':
      return 'https://api.openai.com/v1/chat/completions';
    case 'anthropic':
      return 'https://api.anthropic.com/v1/messages';
    case 'gemini':
      return `https://generativelanguage.googleapis.com/v1beta/models/${model ?? 'MODEL'}:generateContent`;
    case 'openrouter':
      return 'https://openrouter.ai/api/v1/chat/completions';
  }
}

export function authHeaders(id: 'openai' | 'anthropic' | 'gemini' | 'openrouter', key: string) {
  if (id === 'anthropic') {
    return { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' };
  }
  if (id === 'gemini') {
    return { 'x-goog-api-key': key, 'content-type': 'application/json' };
  }
  return { authorization: `Bearer ${key}`, 'content-type': 'application/json' };
}
