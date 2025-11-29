interface LoginButtonProps {
  loggedIn: boolean;
  webId?: string;
  onLogin: () => void;
  onLogout: () => void;
}

export function LoginButton({ loggedIn, webId, onLogin, onLogout }: LoginButtonProps) {
  if (loggedIn) {
    return (
      <div className="login-status">
        <span className="web-id" title={webId}>
          {webId?.split('/').pop() || webId}
        </span>
        <button onClick={onLogout} className="btn btn-logout">
          로그아웃
        </button>
      </div>
    );
  }

  return (
    <button onClick={onLogin} className="btn btn-login">
      Solid 로그인
    </button>
  );
}
