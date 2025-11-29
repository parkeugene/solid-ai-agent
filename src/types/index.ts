export interface FileAttachment {
  id: string;
  name: string;
  type: string;
  size: number;
  content?: string; // base64 for images, text content for text files
  podUrl?: string; // URL in Solid Pod after upload
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  attachments?: FileAttachment[];
}

export interface ChatSession {
  id: string;
  title: string;
  messages: ChatMessage[];
  createdAt: Date;
  updatedAt: Date;
}

export interface UserSession {
  webId: string;
  podUrl: string;
  isLoggedIn: boolean;
}
