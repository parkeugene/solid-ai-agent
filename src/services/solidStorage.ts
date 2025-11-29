import {
  getSolidDataset,
  createSolidDataset,
  saveSolidDatasetAt,
  getThing,
  getThingAll,
  setThing,
  createThing,
  getStringNoLocale,
  setStringNoLocale,
  getDatetime,
  setDatetime,
  getUrl,
  getUrlAll,
  setUrl,
  removeThing
} from '@inrupt/solid-client';
import { RDF, DCTERMS } from '@inrupt/vocab-common-rdf';
import { solidFetch, getWebId } from './solidAuth';
import { ChatSession, ChatMessage } from '../types';

const CHAT_CONTAINER = 'ai-chatbot/';
const CHAT_SESSIONS_FILE = 'sessions.ttl';
const SCHEMA_MESSAGE = 'https://schema.org/Message';
const SCHEMA_TEXT = 'https://schema.org/text';
const SCHEMA_AUTHOR = 'https://schema.org/author';
const SCHEMA_DATE_CREATED = 'https://schema.org/dateCreated';
const PIM_STORAGE = 'http://www.w3.org/ns/pim/space#storage';

let cachedPodUrl: string | null = null;

async function getPodUrl(webId: string): Promise<string> {
  if (cachedPodUrl) return cachedPodUrl;

  try {
    const profileDataset = await getSolidDataset(webId, { fetch: solidFetch });
    const profileThing = getThing(profileDataset, webId);

    if (profileThing) {
      const storageUrls = getUrlAll(profileThing, PIM_STORAGE);
      if (storageUrls.length > 0) {
        cachedPodUrl = storageUrls[0];
        return cachedPodUrl;
      }
    }
  } catch (error) {
    console.error('Failed to get storage from WebID profile:', error);
  }

  // Fallback: try common Inrupt storage pattern
  // WebID: https://id.inrupt.com/username -> Storage: https://storage.inrupt.com/{pod-id}/
  // Since we can't derive it, throw an error
  throw new Error('Could not find Pod storage URL. Please ensure your WebID profile has a pim:storage triple.');
}

async function getChatContainerUrl(webId: string): Promise<string> {
  const podUrl = await getPodUrl(webId);
  return `${podUrl}${CHAT_CONTAINER}`;
}

async function getSessionsUrl(webId: string): Promise<string> {
  const containerUrl = await getChatContainerUrl(webId);
  return `${containerUrl}${CHAT_SESSIONS_FILE}`;
}

async function getSessionFileUrl(webId: string, sessionId: string): Promise<string> {
  const containerUrl = await getChatContainerUrl(webId);
  return `${containerUrl}session-${sessionId}.ttl`;
}

export async function ensureChatContainer(): Promise<void> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const containerUrl = await getChatContainerUrl(webId);

  try {
    await getSolidDataset(containerUrl, { fetch: solidFetch });
  } catch {
    // Container doesn't exist, it will be created when we save the first file
  }
}

export function clearPodUrlCache(): void {
  cachedPodUrl = null;
}

export async function saveChatSession(session: ChatSession): Promise<void> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const sessionUrl = await getSessionFileUrl(webId, session.id);

  // Try to get existing dataset for proper ETag handling
  let dataset;
  try {
    dataset = await getSolidDataset(sessionUrl, { fetch: solidFetch });
    // Remove all existing things to replace with new data
    const existingThings = getThingAll(dataset);
    for (const thing of existingThings) {
      dataset = removeThing(dataset, thing);
    }
  } catch {
    // File doesn't exist yet, create new dataset
    dataset = createSolidDataset();
  }

  // Save session metadata
  let sessionThing = createThing({ name: 'session' });
  sessionThing = setStringNoLocale(sessionThing, DCTERMS.title, session.title);
  sessionThing = setDatetime(sessionThing, DCTERMS.created, session.createdAt);
  sessionThing = setDatetime(sessionThing, DCTERMS.modified, session.updatedAt);
  dataset = setThing(dataset, sessionThing);

  // Save messages
  for (const message of session.messages) {
    let messageThing = createThing({ name: `message-${message.id}` });
    messageThing = setUrl(messageThing, RDF.type, SCHEMA_MESSAGE);
    messageThing = setStringNoLocale(messageThing, SCHEMA_TEXT, message.content);
    messageThing = setStringNoLocale(messageThing, SCHEMA_AUTHOR, message.role);
    messageThing = setDatetime(messageThing, SCHEMA_DATE_CREATED, message.timestamp);
    dataset = setThing(dataset, messageThing);
  }

  await saveSolidDatasetAt(sessionUrl, dataset, { fetch: solidFetch });
  await updateSessionsList(session);
}

async function updateSessionsList(session: ChatSession): Promise<void> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const sessionsUrl = await getSessionsUrl(webId);
  let dataset;

  try {
    dataset = await getSolidDataset(sessionsUrl, { fetch: solidFetch });
    // Remove existing session entry if it exists
    const existingThing = getThing(dataset, `${sessionsUrl}#session-${session.id}`);
    if (existingThing) {
      dataset = removeThing(dataset, existingThing);
    }
  } catch {
    dataset = createSolidDataset();
  }

  let sessionThing = createThing({ name: `session-${session.id}` });
  sessionThing = setStringNoLocale(sessionThing, DCTERMS.identifier, session.id);
  sessionThing = setStringNoLocale(sessionThing, DCTERMS.title, session.title);
  sessionThing = setDatetime(sessionThing, DCTERMS.created, session.createdAt);
  sessionThing = setDatetime(sessionThing, DCTERMS.modified, session.updatedAt);
  dataset = setThing(dataset, sessionThing);

  await saveSolidDatasetAt(sessionsUrl, dataset, { fetch: solidFetch });
}

export async function loadChatSessions(): Promise<ChatSession[]> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const sessionsUrl = await getSessionsUrl(webId);

  try {
    const dataset = await getSolidDataset(sessionsUrl, { fetch: solidFetch });
    const things = getThingAll(dataset);
    const sessions: ChatSession[] = [];

    for (const thing of things) {
      const id = getStringNoLocale(thing, DCTERMS.identifier);
      const title = getStringNoLocale(thing, DCTERMS.title);
      const createdAt = getDatetime(thing, DCTERMS.created);
      const updatedAt = getDatetime(thing, DCTERMS.modified);

      if (id && title && createdAt && updatedAt) {
        sessions.push({
          id,
          title,
          messages: [],
          createdAt,
          updatedAt
        });
      }
    }

    return sessions.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
  } catch {
    return [];
  }
}

export async function loadChatSession(sessionId: string): Promise<ChatSession | null> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const sessionUrl = await getSessionFileUrl(webId, sessionId);

  try {
    const dataset = await getSolidDataset(sessionUrl, { fetch: solidFetch });
    const things = getThingAll(dataset);

    const sessionThing = getThing(dataset, `${sessionUrl}#session`);
    if (!sessionThing) return null;

    const title = getStringNoLocale(sessionThing, DCTERMS.title) || 'Untitled';
    const createdAt = getDatetime(sessionThing, DCTERMS.created) || new Date();
    const updatedAt = getDatetime(sessionThing, DCTERMS.modified) || new Date();

    const messages: ChatMessage[] = [];

    for (const thing of things) {
      const type = getUrl(thing, RDF.type);
      if (type === SCHEMA_MESSAGE) {
        const content = getStringNoLocale(thing, SCHEMA_TEXT);
        const role = getStringNoLocale(thing, SCHEMA_AUTHOR) as 'user' | 'assistant';
        const timestamp = getDatetime(thing, SCHEMA_DATE_CREATED);
        const thingUrl = thing.url;
        const id = thingUrl.split('#message-')[1];

        if (content && role && timestamp && id) {
          messages.push({ id, role, content, timestamp });
        }
      }
    }

    messages.sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime());

    return {
      id: sessionId,
      title,
      messages,
      createdAt,
      updatedAt
    };
  } catch {
    return null;
  }
}

export async function deleteChatSession(sessionId: string): Promise<void> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const sessionUrl = await getSessionFileUrl(webId, sessionId);
  const sessionsUrl = await getSessionsUrl(webId);

  try {
    await solidFetch(sessionUrl, { method: 'DELETE' });
  } catch {
    // Ignore if file doesn't exist
  }

  try {
    let dataset = await getSolidDataset(sessionsUrl, { fetch: solidFetch });
    const sessionThing = getThing(dataset, `${sessionsUrl}#session-${sessionId}`);
    if (sessionThing) {
      dataset = removeThing(dataset, sessionThing);
      await saveSolidDatasetAt(sessionsUrl, dataset, { fetch: solidFetch });
    }
  } catch {
    // Ignore errors
  }
}
