import {
  overwriteFile,
  getFile,
  deleteFile,
  getSolidDataset,
  getThing,
  getUrlAll
} from '@inrupt/solid-client';
import { solidFetch, getWebId } from './solidAuth';
import { FileAttachment } from '../types';

const FILES_CONTAINER = 'ai-chatbot/files/';
const PIM_STORAGE = 'http://www.w3.org/ns/pim/space#storage';

let cachedPodUrl: string | null = null;

async function getPodUrl(): Promise<string> {
  if (cachedPodUrl) return cachedPodUrl;

  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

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

  throw new Error('Could not find Pod storage URL');
}

function getFilesContainerUrl(podUrl: string): string {
  return `${podUrl}${FILES_CONTAINER}`;
}

function base64ToBlob(base64: string, mimeType: string): Blob {
  // Remove data URL prefix if present
  const base64Data = base64.includes(',') ? base64.split(',')[1] : base64;
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Array(byteCharacters.length);

  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }

  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: mimeType });
}

export async function uploadFileToPod(
  file: FileAttachment,
  sessionId: string
): Promise<string> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const podUrl = await getPodUrl();
  const filesUrl = getFilesContainerUrl(podUrl);
  const fileUrl = `${filesUrl}${sessionId}/${file.id}-${file.name}`;

  let blob: Blob;

  if (file.type.startsWith('image/') && file.content) {
    blob = base64ToBlob(file.content, file.type);
  } else if (file.content) {
    blob = new Blob([file.content], { type: file.type });
  } else {
    throw new Error('No file content');
  }

  await overwriteFile(fileUrl, blob, {
    contentType: file.type,
    fetch: solidFetch
  });

  return fileUrl;
}

export async function downloadFileFromPod(fileUrl: string): Promise<Blob> {
  const file = await getFile(fileUrl, { fetch: solidFetch });
  return file;
}

export async function deleteFileFromPod(fileUrl: string): Promise<void> {
  try {
    await deleteFile(fileUrl, { fetch: solidFetch });
  } catch (error) {
    console.error('Failed to delete file:', error);
  }
}

export function clearFilePodUrlCache(): void {
  cachedPodUrl = null;
}
