import { useRef } from 'react';
import { FileAttachment } from '../types';

interface FileUploadProps {
  onFilesSelected: (files: FileAttachment[]) => void;
  disabled?: boolean;
}

const ALLOWED_TYPES = [
  // Text files
  'text/plain',
  'text/markdown',
  'text/csv',
  'application/json',
  'text/html',
  'text/css',
  'text/javascript',
  'application/xml',
  // Images
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp'
];

const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

async function readFileContent(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    if (file.type.startsWith('image/')) {
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    } else {
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
      reader.readAsText(file);
    }
  });
}

export function FileUpload({ onFilesSelected, disabled }: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleClick = () => {
    inputRef.current?.click();
  };

  const handleChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const attachments: FileAttachment[] = [];

    for (const file of Array.from(files)) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        alert(`지원하지 않는 파일 형식입니다: ${file.name}`);
        continue;
      }

      if (file.size > MAX_FILE_SIZE) {
        alert(`파일이 너무 큽니다 (최대 10MB): ${file.name}`);
        continue;
      }

      try {
        const content = await readFileContent(file);
        attachments.push({
          id: generateId(),
          name: file.name,
          type: file.type,
          size: file.size,
          content
        });
      } catch (error) {
        console.error('Failed to read file:', error);
        alert(`파일을 읽는데 실패했습니다: ${file.name}`);
      }
    }

    if (attachments.length > 0) {
      onFilesSelected(attachments);
    }

    // Reset input
    if (inputRef.current) {
      inputRef.current.value = '';
    }
  };

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ALLOWED_TYPES.join(',')}
        onChange={handleChange}
        style={{ display: 'none' }}
      />
      <button
        type="button"
        onClick={handleClick}
        disabled={disabled}
        className="btn btn-upload"
        title="파일 첨부"
      >
        📎
      </button>
    </>
  );
}
