import { ChatMessage, FileAttachment } from '../types';

const OLLAMA_BASE_URL = import.meta.env.VITE_OLLAMA_HOST || 'http://localhost:11434';
const MODEL = import.meta.env.VITE_OLLAMA_MODEL || 'gemma3:12b';

interface OllamaMessage {
  role: 'user' | 'assistant' | 'system';
  content: string;
  images?: string[];
}

interface OllamaResponse {
  model: string;
  message: OllamaMessage;
  done: boolean;
}

function buildMessageContent(content: string, attachments?: FileAttachment[]): string {
  if (!attachments || attachments.length === 0) return content;

  const textAttachments = attachments.filter(
    (f) => !f.type.startsWith('image/')
  );

  if (textAttachments.length === 0) return content;

  let fullContent = content;

  for (const file of textAttachments) {
    if (file.content) {
      fullContent += `\n\n--- 첨부 파일: ${file.name} ---\n${file.content}`;
    }
  }

  return fullContent;
}

function extractBase64Images(attachments?: FileAttachment[]): string[] {
  if (!attachments) return [];

  return attachments
    .filter((f) => f.type.startsWith('image/') && f.content)
    .map((f) => {
      // Remove data URL prefix (data:image/png;base64,)
      const base64 = f.content!;
      return base64.includes(',') ? base64.split(',')[1] : base64;
    });
}

export async function sendMessage(
  messages: ChatMessage[],
  onStream?: (chunk: string) => void,
  systemPrompt?: string
): Promise<string> {
  const ollamaMessages: OllamaMessage[] = [];

  // Add system prompt if provided
  if (systemPrompt) {
    ollamaMessages.push({
      role: 'system',
      content: systemPrompt
    });
  }

  // Add user/assistant messages
  for (const msg of messages) {
    const content = buildMessageContent(msg.content, msg.attachments);
    const images = extractBase64Images(msg.attachments);

    const ollamaMsg: OllamaMessage = {
      role: msg.role,
      content
    };

    if (images.length > 0) {
      ollamaMsg.images = images;
    }

    ollamaMessages.push(ollamaMsg);
  }

  const response = await fetch(`${OLLAMA_BASE_URL}/api/chat`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      model: MODEL,
      messages: ollamaMessages,
      stream: !!onStream
    })
  });

  if (!response.ok) {
    throw new Error(`Ollama API error: ${response.statusText}`);
  }

  if (onStream && response.body) {
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let fullResponse = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      const chunk = decoder.decode(value);
      const lines = chunk.split('\n').filter((line) => line.trim());

      for (const line of lines) {
        try {
          const parsed: OllamaResponse = JSON.parse(line);
          if (parsed.message?.content) {
            fullResponse += parsed.message.content;
            onStream(parsed.message.content);
          }
        } catch {
          // Skip non-JSON lines
        }
      }
    }

    return fullResponse;
  }

  const data: OllamaResponse = await response.json();
  return data.message.content;
}

export async function checkOllamaHealth(): Promise<boolean> {
  try {
    const response = await fetch(`${OLLAMA_BASE_URL}/api/tags`);
    return response.ok;
  } catch {
    return false;
  }
}
