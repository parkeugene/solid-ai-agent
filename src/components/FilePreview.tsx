import { FileAttachment } from '../types';

interface FilePreviewProps {
  files: FileAttachment[];
  onRemove?: (id: string) => void;
  removable?: boolean;
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function getFileIcon(type: string): string {
  if (type.startsWith('image/')) return '🖼️';
  if (type === 'application/json') return '📋';
  if (type === 'text/markdown') return '📝';
  if (type === 'text/csv') return '📊';
  return '📄';
}

export function FilePreview({ files, onRemove, removable = true }: FilePreviewProps) {
  if (files.length === 0) return null;

  return (
    <div className="file-preview-list">
      {files.map((file) => (
        <div key={file.id} className="file-preview-item">
          {file.type.startsWith('image/') && file.content ? (
            <img
              src={file.content}
              alt={file.name}
              className="file-preview-image"
            />
          ) : (
            <span className="file-preview-icon">{getFileIcon(file.type)}</span>
          )}
          <div className="file-preview-info">
            <span className="file-preview-name" title={file.name}>
              {file.name}
            </span>
            <span className="file-preview-size">{formatFileSize(file.size)}</span>
          </div>
          {removable && onRemove && (
            <button
              type="button"
              onClick={() => onRemove(file.id)}
              className="file-preview-remove"
              title="제거"
            >
              ×
            </button>
          )}
        </div>
      ))}
    </div>
  );
}
