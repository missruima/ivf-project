import { afterEach, expect, it, vi } from 'vitest';
import { streamFlash } from './flash';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

it('only sends allowed fields to direct Flash and preserves the text stream', async () => {
  vi.stubEnv('DEEPSEEK_API_KEY', 'fixture');
  vi.stubEnv('ANTHROPIC_API_KEY', 'unused');
  vi.stubEnv('ANTHROPIC_AUTH_TOKEN', 'unused');
  vi.stubEnv('ANTHROPIC_BASE_URL', 'https://example.invalid');
  const events = [
    { type: 'message_start', message: { id: 'fixture', type: 'message', role: 'assistant', content: [],
      usage: { input_tokens: 1, output_tokens: 0 } } },
    { type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } },
    { type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'example' } },
    { type: 'content_block_stop', index: 0 },
    { type: 'message_delta', delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 1 } },
    { type: 'message_stop' },
  ];
  const query = vi.fn(async (url: string, init: RequestInit) => {
    expect(String(url)).toBe('https://api.deepseek.com/anthropic/v1/messages');
    expect(init.redirect).toBe('error');
    expect(init.cache).toBe('no-store');
    const headers = new Headers(init.headers);
    expect(headers.get('x-api-key')).toBe('fixture');
    expect(headers.get('authorization')).toBeNull();
    const body = JSON.parse(String(init.body));
    expect(body.model).toBe('deepseek-flash');
    expect(body.thinking).toEqual({ type: 'disabled' });
    expect(body.messages).toEqual([{ role: 'user', content: 'test' }]);
    expect(body.max_tokens).toBe(80);
    return new Response(events.map(e => 'event: ' + e.type + '\ndata: ' + JSON.stringify(e) + '\n\n').join(''),
      { headers: { 'Content-Type': 'text/event-stream' } });
  });
  vi.stubGlobal('fetch', query);
  const input = { role: 'user' as const, content: 'test', unrelated: 'ignored' };
  let result = '';
  for await (const e of streamFlash('test', [input], 80, AbortSignal.timeout(5000))) {
    if (e.type === 'content_block_delta' && e.delta.type === 'text_delta') result += e.delta.text;
  }
  expect(result).toBe('example');
  vi.stubEnv('DEEPSEEK_API_KEY', '');
  expect(() => streamFlash('test', [input], 80, AbortSignal.timeout(5000))).toThrow('not configured');
  expect(query).toHaveBeenCalledTimes(1);
});
