import { useState, useEffect, useCallback } from 'react';
import {
  initializeSession,
  solidLogin,
  solidLogout,
  getSession,
  isLoggedIn,
  getWebId
} from '../services/solidAuth';
import { clearPodUrlCache } from '../services/solidStorage';

export function useSolidAuth() {
  const [loggedIn, setLoggedIn] = useState(false);
  const [webId, setWebId] = useState<string | undefined>();
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const init = async () => {
      await initializeSession();
      setLoggedIn(isLoggedIn());
      setWebId(getWebId());
      setLoading(false);
    };
    init();

    const session = getSession();
    const handleSessionChange = () => {
      setLoggedIn(session.info.isLoggedIn);
      setWebId(session.info.webId);
    };

    session.events.on('login', handleSessionChange);
    session.events.on('logout', handleSessionChange);

    return () => {
      session.events.off('login', handleSessionChange);
      session.events.off('logout', handleSessionChange);
    };
  }, []);

  const login = useCallback(async () => {
    await solidLogin();
  }, []);

  const logout = useCallback(async () => {
    await solidLogout();
    clearPodUrlCache();
    setLoggedIn(false);
    setWebId(undefined);
  }, []);

  return {
    loggedIn,
    webId,
    loading,
    login,
    logout
  };
}
