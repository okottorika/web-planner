export async function streamGroqChat(
  apiKey: string,
  model: string,
  systemPrompt: string,
  messages: { role: string; content: string }[],
  onChunk: (chunk: string) => void,
  onDone: () => void,
  onError: (error: string) => void
) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 60000);

  try {
    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          ...messages.map((m) => ({ role: m.role, content: m.content })),
        ],
        stream: true,
        temperature: 0.7,
        max_tokens: 4096,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errText = '';
      try {
        errText = await response.text();
      } catch {
        errText = `HTTP ${response.status}`;
      }

      if (response.status === 401 || response.status === 403) {
        onError('Invalid API key. Please check your Groq API key in Settings.');
        return;
      }
      if (response.status === 429) {
        onError('Rate limited. Please wait a moment and try again.');
        return;
      }
      if (response.status === 404) {
        onError(`Model "${model}" not found. Try a different model in Settings.`);
        return;
      }
      onError(`API error (${response.status}): ${errText}`);
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      onError('No response body received from API.');
      return;
    }

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          onDone();
          return;
        }
        try {
          const parsed = JSON.parse(data);
          const content = parsed.choices?.[0]?.delta?.content;
          if (content) onChunk(content);
        } catch {
          // Skip malformed JSON chunks
        }
      }
    }

    onDone();
  } catch (err: any) {
    clearTimeout(timeoutId);

    if (err.name === 'AbortError') {
      onError('Request timed out. Please try again.');
      return;
    }

    if (err instanceof TypeError && err.message === 'Failed to fetch') {
      onError(
        'Could not reach the Groq API. Please check:\n\n' +
        '1. Your API key is correct (get one at console.groq.com/keys)\n' +
        '2. You have an active internet connection\n' +
        '3. No browser extension is blocking the request'
      );
      return;
    }

    onError(err.message || 'Unknown network error');
  }
}