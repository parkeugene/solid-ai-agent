import { useState, KeyboardEvent } from 'react';
import { FileAttachment } from '../types';
import { FileUpload } from './FileUpload';
import { FilePreview } from './FilePreview';
import { HealthCheckupButton } from './HealthCheckupButton';

interface ChatInputProps {
  onSend: (message: string, attachments?: FileAttachment[]) => void;
  onHealthAnalyze?: (checkupData: string) => void;
  disabled?: boolean;
  loggedIn?: boolean;
}

export function ChatInput({ onSend, onHealthAnalyze, disabled, loggedIn = false }: ChatInputProps) {
  const [input, setInput] = useState('');
  const [attachments, setAttachments] = useState<FileAttachment[]>([]);

  const handleSend = () => {
    if ((input.trim() || attachments.length > 0) && !disabled) {
      onSend(input.trim(), attachments.length > 0 ? attachments : undefined);
      setInput('');
      setAttachments([]);
    }
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFilesSelected = (files: FileAttachment[]) => {
    setAttachments((prev) => [...prev, ...files]);
  };

  const handleRemoveFile = (id: string) => {
    setAttachments((prev) => prev.filter((f) => f.id !== id));
  };

  return (
    <div className="chat-input-container">
      <FilePreview
        files={attachments}
        onRemove={handleRemoveFile}
        removable={!disabled}
      />
      <div className="chat-input">
        <FileUpload onFilesSelected={handleFilesSelected} disabled={disabled} />
        {onHealthAnalyze && (
          <HealthCheckupButton
            onAnalyze={onHealthAnalyze}
            disabled={disabled}
            loggedIn={loggedIn}
          />
        )}
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="메시지를 입력하세요..."
          disabled={disabled}
          rows={1}
        />
        <button
          onClick={handleSend}
          disabled={disabled || (!input.trim() && attachments.length === 0)}
          className="btn btn-send"
        >
          전송
        </button>
      </div>
    </div>
  );
}
