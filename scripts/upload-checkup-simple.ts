#!/usr/bin/env npx ts-node

/**
 * Solid Pod 건강검진 데이터 업로더 (Client Credentials 방식)
 *
 * 사용법:
 * 1. Inrupt PodSpaces에서 Client Credentials 생성:
 *    https://login.inrupt.com/registration.html
 *
 * 2. .env 파일에 추가:
 *    SOLID_CLIENT_ID=your-client-id
 *    SOLID_CLIENT_SECRET=your-client-secret
 *    SOLID_IDENTITY_PROVIDER=https://login.inrupt.com
 *
 * 3. 실행:
 *    npx ts-node scripts/upload-checkup-simple.ts -f ./checkup-data.json
 */

import { program } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import {
  getSolidDataset,
  getThing,
  getUrlAll,
  overwriteFile
} from '@inrupt/solid-client';
import { Session } from '@inrupt/solid-client-authn-node';
import * as dotenv from 'dotenv';

dotenv.config();

const PIM_STORAGE = 'http://www.w3.org/ns/pim/space#storage';
const CHECKUP_CONTAINER = 'checkup/';

interface UploadOptions {
  file: string;
  name?: string;
  webid: string;
}

interface ListOptions {
  webid: string;
}

async function createAuthenticatedSession(): Promise<Session> {
  const clientId = process.env.SOLID_CLIENT_ID;
  const clientSecret = process.env.SOLID_CLIENT_SECRET;
  const identityProvider = process.env.SOLID_IDENTITY_PROVIDER || 'https://login.inrupt.com';

  if (!clientId || !clientSecret) {
    console.error('Error: SOLID_CLIENT_ID와 SOLID_CLIENT_SECRET 환경변수가 필요합니다.');
    console.error('\nInrupt에서 Client Credentials를 생성하세요:');
    console.error('https://login.inrupt.com/registration.html\n');
    process.exit(1);
  }

  const session = new Session();

  await session.login({
    oidcIssuer: identityProvider,
    clientId,
    clientSecret,
    tokenType: 'Bearer'
  });

  if (!session.info.isLoggedIn) {
    throw new Error('로그인에 실패했습니다.');
  }

  return session;
}

async function getPodUrl(session: Session, webId: string): Promise<string> {
  const profileDataset = await getSolidDataset(webId, { fetch: session.fetch });
  const profileThing = getThing(profileDataset, webId);

  if (profileThing) {
    const storageUrls = getUrlAll(profileThing, PIM_STORAGE);
    if (storageUrls.length > 0) {
      return storageUrls[0];
    }
  }

  throw new Error('Could not find Pod storage URL');
}

async function uploadCheckupData(options: UploadOptions): Promise<void> {
  const { file, name, webid } = options;

  // Validate file exists
  if (!fs.existsSync(file)) {
    console.error(`Error: 파일을 찾을 수 없습니다: ${file}`);
    process.exit(1);
  }

  // Read and validate JSON
  let jsonContent: string;
  try {
    jsonContent = fs.readFileSync(file, 'utf-8');
    JSON.parse(jsonContent); // Validate JSON
  } catch (error) {
    console.error(`Error: 유효하지 않은 JSON 파일입니다: ${file}`);
    process.exit(1);
  }

  const fileName = name || path.basename(file);

  console.log('\n=== Solid Pod 건강검진 데이터 업로더 ===\n');
  console.log(`파일: ${file}`);
  console.log(`저장될 이름: ${fileName}`);
  console.log(`WebID: ${webid}\n`);

  const session = await createAuthenticatedSession();
  console.log('✅ 로그인 성공!\n');

  try {
    const podUrl = await getPodUrl(session, webid);
    console.log(`Pod URL: ${podUrl}`);

    const targetUrl = `${podUrl}${CHECKUP_CONTAINER}${fileName}`;
    console.log(`업로드 위치: ${targetUrl}\n`);

    const blob = new Blob([jsonContent], { type: 'application/json' });

    await overwriteFile(targetUrl, blob, {
      contentType: 'application/json',
      fetch: session.fetch
    });

    console.log('✅ 업로드 완료!\n');
    console.log(`파일 URL: ${targetUrl}`);
  } catch (error) {
    console.error('업로드 중 오류:', error);
    process.exit(1);
  } finally {
    await session.logout();
  }
}

async function listCheckupFiles(options: ListOptions): Promise<void> {
  const { webid } = options;

  console.log('\n=== Solid Pod 건강검진 파일 목록 ===\n');
  console.log(`WebID: ${webid}\n`);

  const session = await createAuthenticatedSession();
  console.log('✅ 로그인 성공!\n');

  try {
    const podUrl = await getPodUrl(session, webid);
    const checkupUrl = `${podUrl}${CHECKUP_CONTAINER}`;

    console.log(`검색 위치: ${checkupUrl}\n`);

    const dataset = await getSolidDataset(checkupUrl, { fetch: session.fetch });
    console.log('checkup 디렉토리의 파일들:');
    console.log(dataset);
  } catch (error) {
    console.error('파일 목록 조회 중 오류:', error);
  } finally {
    await session.logout();
  }
}

program
  .name('upload-checkup')
  .description('건강검진 JSON 데이터를 Solid Pod에 업로드합니다');

program
  .command('upload')
  .description('건강검진 데이터 업로드')
  .requiredOption('-f, --file <path>', '업로드할 JSON 파일 경로')
  .requiredOption('-w, --webid <webid>', 'Solid WebID URL')
  .option('-n, --name <name>', '저장될 파일 이름 (기본: 원본 파일명)')
  .action(uploadCheckupData);

program
  .command('list')
  .description('업로드된 건강검진 파일 목록 조회')
  .requiredOption('-w, --webid <webid>', 'Solid WebID URL')
  .action(listCheckupFiles);

program.parse();
