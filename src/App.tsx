import { useSolidAuth } from './hooks/useSolidAuth';
import { LoginButton } from './components/LoginButton';
import { Chat } from './components/Chat';
import './App.css';

export function App() {
  const { loggedIn, webId, loading, login, logout } = useSolidAuth();

  if (loading) {
    return (
      <div className="app">
        <div className="loading">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="header">
        <h1>Solid AI Chatbot</h1>
        <LoginButton
          loggedIn={loggedIn}
          webId={webId}
          onLogin={login}
          onLogout={logout}
        />
      </header>
      <main className="main">
        <Chat loggedIn={loggedIn} />
      </main>
    </div>
  );
}
