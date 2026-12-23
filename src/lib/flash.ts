import Anthropic from '@anthropic-ai/sdk';
import type { ChatMessageInput } from './request-validation';

// The SDK handles the Messages stream. No alternate provider or model fallback.
export function streamFlash(system: string, messages: ChatMessageInput[], maxTokens: number, signal: AbortSignal) {
  const apiKey = process.env.DEEPSEEK_API_KEY?.trim();
  if (!apiKey) throw new Error('Chat is not configured');
  const client = new Anthropic({
    apiKey,
    authToken: null,
    baseURL: 'https://api.deepseek.com/anthropic',
    maxRetries: 0,
    fetchOptions: { redirect: 'error', cache: 'no-store' },
  });
  return client.messages.stream({
    model: 'deepseek-flash',
    thinking: { type: 'disabled' },
    system,
    max_tokens: maxTokens,
    messages: messages.map(({ role, content }) => ({ role, content })),
  }, { signal });
}
