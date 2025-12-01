#!/usr/bin/env npx ts-node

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
import * as readline from 'readline';

dotenv.config();

const PIM_STORAGE = 'http://www.w3.org/ns/pim/space#storage';
const CHECKUP_CONTAINER = 'checkup/';

interface UploadOptions {
  file: string;
  name?: string;
}

async function prompt(question: string): Promise<string> {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  return new Promise((resolve) => {
    rl.question(question, (answer) => {
      rl.close();
      resolve(answer);
    });
  });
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
  const { file, name } = options;

  // Validate file exists
  if (!fs.existsSync(file)) {
    console.error(`Error: File not found: ${file}`);
    process.exit(1);
  }

  // Read and validate JSON
  let jsonContent: string;
  try {
    jsonContent = fs.readFileSync(file, 'utf-8');
    JSON.parse(jsonContent); // Validate JSON
  } catch (error) {
    console.error(`Error: Invalid JSON file: ${file}`);
    process.exit(1);
  }

  const fileName = name || path.basename(file);

  // Create session and login
  const session = new Session();

  const identityProvider = process.env.VITE_SOLID_IDENTITY_PROVIDER || 'https://login.inrupt.com';

  console.log('\n=== Solid Pod 건강검진 데이터 업로더 ===\n');
  console.log(`Identity Provider: ${identityProvider}`);
  console.log(`파일: ${file}`);
  console.log(`저장될 이름: ${fileName}\n`);

  // Interactive login
  console.log('로그인을 진행합니다...');
  console.log('브라우저에서 로그인 후 리다이렉트된 URL을 복사해서 붙여넣으세요.\n');

  await session.login({
    oidcIssuer: identityProvider,
    redirectUrl: 'http://localhost:3001/callback',
    handleRedirect: (redirectUrl) => {
      console.log(`\n다음 URL을 브라우저에서 열어 로그인하세요:\n`);
      console.log(redirectUrl);
      console.log('\n');
    }
  });

  // Wait for callback URL input
  const callbackUrl = await prompt('로그인 후 리다이렉트된 전체 URL을 입력하세요: ');

  try {
    await session.handleIncomingRedirect(callbackUrl);
  } catch (error) {
    console.error('로그인 처리 중 오류:', error);
    process.exit(1);
  }

  if (!session.info.isLoggedIn || !session.info.webId) {
    console.error('로그인에 실패했습니다.');
    process.exit(1);
  }

  console.log(`\n로그인 성공! WebID: ${session.info.webId}\n`);

  try {
    // Get Pod URL
    const podUrl = await getPodUrl(session, session.info.webId);
    console.log(`Pod URL: ${podUrl}`);

    // Upload file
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

program
  .name('upload-checkup')
  .description('건강검진 JSON 데이터를 Solid Pod에 업로드합니다')
  .requiredOption('-f, --file <path>', '업로드할 JSON 파일 경로')
  .option('-n, --name <name>', '저장될 파일 이름 (기본: 원본 파일명)')
  .action(uploadCheckupData);

program.parse();
