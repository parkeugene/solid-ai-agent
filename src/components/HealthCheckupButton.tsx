import { useState } from 'react';
import {
  listCheckupFiles,
  loadCheckupData,
  formatCheckupDataForLLM,
  CheckupFile,
  CheckupData
} from '../services/healthDataService';

interface HealthCheckupButtonProps {
  onAnalyze: (checkupData: string) => void;
  disabled?: boolean;
  loggedIn: boolean;
}

export function HealthCheckupButton({ onAnalyze, disabled, loggedIn }: HealthCheckupButtonProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [files, setFiles] = useState<CheckupFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedData, setSelectedData] = useState<CheckupData | null>(null);

  const handleOpen = async () => {
    if (!loggedIn) {
      alert('건강검진 데이터를 불러오려면 로그인이 필요합니다.');
      return;
    }

    setIsOpen(true);
    setLoading(true);

    try {
      const checkupFiles = await listCheckupFiles();
      setFiles(checkupFiles);
    } catch (error) {
      console.error('Failed to load checkup files:', error);
      alert('건강검진 파일 목록을 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleSelectFile = async (file: CheckupFile) => {
    setLoading(true);
    try {
      const data = await loadCheckupData(file.url);
      if (data) {
        setSelectedData(data);
      } else {
        alert('파일을 불러오는데 실패했습니다.');
      }
    } catch (error) {
      console.error('Failed to load checkup data:', error);
      alert('건강검진 데이터를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyze = () => {
    if (selectedData) {
      const formattedData = formatCheckupDataForLLM(selectedData);
      onAnalyze(formattedData);
      setIsOpen(false);
      setSelectedData(null);
    }
  };

  const handleClose = () => {
    setIsOpen(false);
    setSelectedData(null);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleOpen}
        disabled={disabled}
        className="btn btn-health"
        title="건강검진 분석"
      >
        🏥
      </button>

      {isOpen && (
        <div className="modal-overlay" onClick={handleClose}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3>건강검진 데이터 선택</h3>
              <button className="modal-close" onClick={handleClose}>×</button>
            </div>

            <div className="modal-body">
              {loading ? (
                <div className="modal-loading">불러오는 중...</div>
              ) : selectedData ? (
                <div className="checkup-preview">
                  <div className="checkup-info">
                    <p><strong>검진일:</strong> {selectedData.checkupDate || '-'}</p>
                    <p><strong>검진기관:</strong> {selectedData.institution || '-'}</p>
                    {selectedData.summary?.overallResult && (
                      <p><strong>종합결과:</strong> {selectedData.summary.overallResult}</p>
                    )}
                  </div>
                  <div className="checkup-actions">
                    <button className="btn" onClick={() => setSelectedData(null)}>
                      다른 파일 선택
                    </button>
                    <button className="btn btn-primary" onClick={handleAnalyze}>
                      이 데이터로 분석 요청
                    </button>
                  </div>
                </div>
              ) : files.length === 0 ? (
                <div className="modal-empty">
                  <p>건강검진 데이터가 없습니다.</p>
                  <p className="modal-hint">
                    Pod의 <code>checkup/</code> 폴더에 JSON 파일을 업로드하세요.
                  </p>
                </div>
              ) : (
                <ul className="checkup-file-list">
                  {files.map((file) => (
                    <li key={file.url}>
                      <button
                        className="checkup-file-item"
                        onClick={() => handleSelectFile(file)}
                      >
                        <span className="file-icon">📋</span>
                        <span className="file-name">{file.name}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
