import {
  login,
  logout,
  handleIncomingRedirect,
  getDefaultSession,
  fetch as solidFetch
} from '@inrupt/solid-client-authn-browser';

const IDENTITY_PROVIDER = import.meta.env.VITE_SOLID_IDENTITY_PROVIDER || 'https://login.inrupt.com';

export async function initializeSession(): Promise<void> {
  await handleIncomingRedirect({ restorePreviousSession: true });
}

export async function solidLogin(): Promise<void> {
  await login({
    oidcIssuer: IDENTITY_PROVIDER,
    redirectUrl: window.location.href,
    clientName: 'Solid AI Chatbot'
  });
}

export async function solidLogout(): Promise<void> {
  await logout();
}

export function getSession() {
  return getDefaultSession();
}

export function isLoggedIn(): boolean {
  return getDefaultSession().info.isLoggedIn;
}

export function getWebId(): string | undefined {
  return getDefaultSession().info.webId;
}

export { solidFetch };
