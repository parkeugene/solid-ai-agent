import Markdown from 'react-markdown';
import { ChatMessage as ChatMessageType } from '../types';
import { FilePreview } from './FilePreview';

interface ChatMessageProps {
  message: ChatMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isUser = message.role === 'user';

  return (
    <div className={`message ${isUser ? 'message-user' : 'message-assistant'}`}>
      <div className="message-avatar">
        {isUser ? '👤' : '🤖'}
      </div>
      <div className="message-content">
        {message.attachments && message.attachments.length > 0 && (
          <FilePreview files={message.attachments} removable={false} />
        )}
        {message.content && (
          <div className="message-text">
            {isUser ? (
              message.content
            ) : (
              <Markdown>{message.content}</Markdown>
            )}
          </div>
        )}
        <div className="message-time">
          {message.timestamp.toLocaleTimeString()}
        </div>
      </div>
    </div>
  );
}
