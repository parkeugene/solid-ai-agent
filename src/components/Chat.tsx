import { useState, useEffect, useRef, useCallback } from 'react';
import Markdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ChatMessage as ChatMessageType, ChatSession, FileAttachment } from '../types';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { SessionList } from './SessionList';
import { sendMessage, checkOllamaHealth } from '../services/ollamaService';
import {
  saveChatSession,
  loadChatSessions,
  loadChatSession,
  deleteChatSession,
  ensureChatContainer
} from '../services/solidStorage';
import { uploadFileToPod } from '../services/solidFileStorage';
import { getHealthAnalysisPrompt } from '../services/healthDataService';

interface ChatProps {
  loggedIn: boolean;
}

function generateId(): string {
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

export function Chat({ loggedIn }: ChatProps) {
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [currentSession, setCurrentSession] = useState<ChatSession | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingContent, setStreamingContent] = useState('');
  const [ollamaReady, setOllamaReady] = useState(false);
  const [systemPrompt, setSystemPrompt] = useState<string | undefined>();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    checkOllamaHealth().then(setOllamaReady);
  }, []);

  useEffect(() => {
    if (loggedIn) {
      loadSessions();
    } else {
      setSessions([]);
      setCurrentSession(null);
    }
  }, [loggedIn]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession?.messages, streamingContent]);

  const loadSessions = async () => {
    try {
      await ensureChatContainer();
      const loadedSessions = await loadChatSessions();
      setSessions(loadedSessions);
    } catch (error) {
      console.error('Failed to load sessions:', error);
    }
  };

  const createNewSession = useCallback(() => {
    const newSession: ChatSession = {
      id: generateId(),
      title: '새 대화',
      messages: [],
      createdAt: new Date(),
      updatedAt: new Date()
    };
    setCurrentSession(newSession);
  }, []);

  const selectSession = async (sessionId: string) => {
    try {
      const session = await loadChatSession(sessionId);
      if (session) {
        setCurrentSession(session);
      }
    } catch (error) {
      console.error('Failed to load session:', error);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    try {
      await deleteChatSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (currentSession?.id === sessionId) {
        setCurrentSession(null);
      }
    } catch (error) {
      console.error('Failed to delete session:', error);
    }
  };

  const handleSendMessage = async (content: string, attachments?: FileAttachment[]) => {
    if (!currentSession || isLoading) return;

    // Upload files to Solid Pod if logged in
    let processedAttachments = attachments;
    if (loggedIn && attachments && attachments.length > 0) {
      try {
        processedAttachments = await Promise.all(
          attachments.map(async (file) => {
            const podUrl = await uploadFileToPod(file, currentSession.id);
            return { ...file, podUrl };
          })
        );
      } catch (uploadError) {
        console.error('Failed to upload files:', uploadError);
        // Continue with local files even if upload fails
      }
    }

    const userMessage: ChatMessageType = {
      id: generateId(),
      role: 'user',
      content,
      timestamp: new Date(),
      attachments: processedAttachments
    };

    const updatedMessages = [...currentSession.messages, userMessage];
    const updatedSession: ChatSession = {
      ...currentSession,
      messages: updatedMessages,
      title: currentSession.messages.length === 0 ? content.slice(0, 30) || '파일 첨부' : currentSession.title,
      updatedAt: new Date()
    };

    setCurrentSession(updatedSession);
    setIsLoading(true);
    setStreamingContent('');

    try {
      const response = await sendMessage(
        updatedMessages,
        (chunk) => {
          setStreamingContent((prev) => prev + chunk);
        },
        systemPrompt
      );

      // Clear system prompt after use
      setSystemPrompt(undefined);

      const assistantMessage: ChatMessageType = {
        id: generateId(),
        role: 'assistant',
        content: response,
        timestamp: new Date()
      };

      const finalSession: ChatSession = {
        ...updatedSession,
        messages: [...updatedMessages, assistantMessage],
        updatedAt: new Date()
      };

      setCurrentSession(finalSession);
      setStreamingContent('');

      if (loggedIn) {
        try {
          await saveChatSession(finalSession);
          await loadSessions();
        } catch (saveError) {
          console.error('Failed to save to Solid Pod:', saveError);
          alert('대화는 완료되었지만 Solid Pod에 저장하지 못했습니다. Pod 접근 권한을 확인해주세요.');
        }
      }
    } catch (error) {
      console.error('Failed to send message:', error);
      alert('메시지 전송에 실패했습니다. Ollama가 실행 중인지 확인해주세요.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleHealthAnalyze = async (checkupData: string) => {
    // Set system prompt for health analysis
    setSystemPrompt(getHealthAnalysisPrompt());

    const userMessage = `다음은 제 건강검진 결과입니다. 분석하고 건강 조언을 해주세요.\n\n${checkupData}`;

    if (!currentSession) {
      // Create new session for health analysis
      const newSession: ChatSession = {
        id: generateId(),
        title: '건강검진 분석',
        messages: [],
        createdAt: new Date(),
        updatedAt: new Date()
      };
      setCurrentSession(newSession);

      // Wait for state update and then send message
      setTimeout(() => {
        handleSendMessage(userMessage);
      }, 100);
    } else {
      handleSendMessage(userMessage);
    }
  };

  if (!ollamaReady) {
    return (
      <div className="chat-container">
        <div className="chat-warning">
          <h3>Ollama 연결 실패</h3>
          <p>Ollama가 실행 중인지 확인해주세요.</p>
          <code>ollama serve</code>
          <button onClick={() => checkOllamaHealth().then(setOllamaReady)} className="btn">
            다시 확인
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-container">
      {loggedIn && (
        <SessionList
          sessions={sessions}
          currentSessionId={currentSession?.id}
          onSelectSession={selectSession}
          onNewSession={createNewSession}
          onDeleteSession={handleDeleteSession}
        />
      )}
      <div className="chat-main">
        {!currentSession ? (
          <div className="chat-welcome">
            <h2>Solid AI Chatbot</h2>
            <p>
              {loggedIn
                ? '새 대화를 시작하거나 이전 대화를 선택하세요.'
                : '로그인하면 대화 기록이 Solid Pod에 저장됩니다.'}
            </p>
            <button onClick={createNewSession} className="btn btn-primary">
              새 대화 시작
            </button>
          </div>
        ) : (
          <>
            <div className="chat-messages">
              {currentSession.messages.map((message) => (
                <ChatMessage key={message.id} message={message} />
              ))}
              {streamingContent && (
                <div className="message message-assistant">
                  <div className="message-avatar">🤖</div>
                  <div className="message-content">
                    <div className="message-text">
                      <Markdown remarkPlugins={[remarkGfm]}>{streamingContent}</Markdown>
                    </div>
                  </div>
                </div>
              )}
              <div ref={messagesEndRef} />
            </div>
            <ChatInput
              onSend={handleSendMessage}
              onHealthAnalyze={handleHealthAnalyze}
              disabled={isLoading}
              loggedIn={loggedIn}
            />
          </>
        )}
      </div>
    </div>
  );
}
