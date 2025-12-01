import {
  getSolidDataset,
  getContainedResourceUrlAll,
  getThing,
  getUrlAll,
  getFile
} from '@inrupt/solid-client';
import { solidFetch, getWebId } from './solidAuth';

const PIM_STORAGE = 'http://www.w3.org/ns/pim/space#storage';
const CHECKUP_CONTAINER = 'checkup/';

export interface CheckupFile {
  name: string;
  url: string;
}

export interface CheckupData {
  checkupDate?: string;
  institution?: string;
  personalInfo?: {
    name?: string;
    birthDate?: string;
    gender?: string;
    height?: number;
    weight?: number;
  };
  vitalSigns?: Record<string, unknown>;
  bloodTest?: Record<string, unknown>;
  bodyComposition?: Record<string, unknown>;
  cancerScreening?: Record<string, unknown>;
  summary?: {
    overallResult?: string;
    recommendations?: string[];
  };
  [key: string]: unknown;
}

let cachedPodUrl: string | null = null;

async function getPodUrl(): Promise<string> {
  if (cachedPodUrl) return cachedPodUrl;

  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const profileDataset = await getSolidDataset(webId, { fetch: solidFetch });
  const profileThing = getThing(profileDataset, webId);

  if (profileThing) {
    const storageUrls = getUrlAll(profileThing, PIM_STORAGE);
    if (storageUrls.length > 0) {
      cachedPodUrl = storageUrls[0];
      return cachedPodUrl;
    }
  }

  throw new Error('Could not find Pod storage URL');
}

export async function getCheckupContainerUrl(): Promise<string> {
  const podUrl = await getPodUrl();
  return `${podUrl}${CHECKUP_CONTAINER}`;
}

export async function listCheckupFiles(): Promise<CheckupFile[]> {
  const webId = getWebId();
  if (!webId) throw new Error('Not logged in');

  const containerUrl = await getCheckupContainerUrl();

  try {
    const dataset = await getSolidDataset(containerUrl, { fetch: solidFetch });
    const resourceUrls = getContainedResourceUrlAll(dataset);

    return resourceUrls
      .filter((url) => url.endsWith('.json'))
      .map((url) => ({
        name: decodeURIComponent(url.split('/').pop() || ''),
        url
      }));
  } catch (error) {
    console.error('Failed to list checkup files:', error);
    return [];
  }
}

export async function loadCheckupData(fileUrl: string): Promise<CheckupData | null> {
  try {
    const file = await getFile(fileUrl, { fetch: solidFetch });
    const text = await file.text();
    return JSON.parse(text) as CheckupData;
  } catch (error) {
    console.error('Failed to load checkup data:', error);
    return null;
  }
}

export function formatCheckupDataForLLM(data: CheckupData): string {
  const lines: string[] = [];

  lines.push('## 건강검진 결과\n');

  if (data.checkupDate || data.institution) {
    lines.push(`- **검진일**: ${data.checkupDate || '-'}`);
    lines.push(`- **검진기관**: ${data.institution || '-'}`);
  }

  if (data.personalInfo) {
    lines.push('\n### 신체 정보\n');
    lines.push('| 항목 | 값 |');
    lines.push('|------|-----|');
    const p = data.personalInfo;
    if (p.gender) lines.push(`| 성별 | ${p.gender} |`);
    if (p.height) lines.push(`| 키 | ${p.height}cm |`);
    if (p.weight) lines.push(`| 체중 | ${p.weight}kg |`);
  }

  if (data.vitalSigns) {
    lines.push('\n### 활력 징후\n');
    lines.push('| 항목 | 측정값 | 상태 |');
    lines.push('|------|--------|------|');
    for (const [key, value] of Object.entries(data.vitalSigns)) {
      if (typeof value === 'object' && value !== null) {
        const v = value as Record<string, unknown>;
        if (v.systolic && v.diastolic) {
          lines.push(`| ${key} | ${v.systolic}/${v.diastolic} ${v.unit || ''} | ${v.status || '-'} |`);
        } else {
          lines.push(`| ${key} | ${v.value} ${v.unit || ''} | ${v.status || '-'} |`);
        }
      }
    }
  }

  if (data.bloodTest) {
    lines.push('\n### 혈액 검사\n');
    lines.push('| 항목 | 측정값 | 정상범위 | 상태 |');
    lines.push('|------|--------|----------|------|');
    for (const [key, value] of Object.entries(data.bloodTest)) {
      if (typeof value === 'object' && value !== null) {
        const v = value as Record<string, unknown>;
        const status = v.status as string || '-';
        const statusEmoji = status === '정상' ? '✅' : status === '경계' ? '⚠️' : status === '주의' ? '⚠️' : '❌';
        lines.push(`| ${key} | ${v.value} ${v.unit || ''} | ${v.normalRange || '-'} | ${statusEmoji} ${status} |`);
      }
    }
  }

  if (data.bodyComposition) {
    lines.push('\n### 체성분\n');
    lines.push('| 항목 | 측정값 | 상태 |');
    lines.push('|------|--------|------|');
    for (const [key, value] of Object.entries(data.bodyComposition)) {
      if (typeof value === 'object' && value !== null) {
        const v = value as Record<string, unknown>;
        lines.push(`| ${key} | ${v.value}${v.unit || ''} | ${v.status || '-'} |`);
      }
    }
  }

  if (data.cancerScreening) {
    lines.push('\n### 암 검진\n');
    lines.push('| 검사 항목 | 검사 방법 | 결과 | 소견 |');
    lines.push('|-----------|-----------|------|------|');
    for (const [key, value] of Object.entries(data.cancerScreening)) {
      if (typeof value === 'object' && value !== null) {
        const v = value as Record<string, unknown>;
        lines.push(`| ${key} | ${v.method || '-'} | ${v.result || '-'} | ${v.findings || '-'} |`);
      }
    }
  }

  if (data.summary) {
    lines.push('\n### 종합 소견\n');
    if (data.summary.overallResult) {
      lines.push(`**전체 결과**: ${data.summary.overallResult}\n`);
    }
    if (data.summary.recommendations && data.summary.recommendations.length > 0) {
      lines.push('**권고사항**:');
      data.summary.recommendations.forEach((rec, i) => {
        lines.push(`${i + 1}. ${rec}`);
      });
    }
  }

  return lines.join('\n');
}

export function getHealthAnalysisPrompt(): string {
  return `당신은 건강 상담 전문가입니다. 제공된 건강검진 결과를 분석하고 다음을 포함한 상세한 건강 조언을 제공해주세요:

1. **검진 결과 요약**: 주요 수치들의 상태를 간단히 요약
2. **주의가 필요한 항목**: 경계 또는 이상 수치가 있는 항목들을 설명
3. **건강 위험 요소**: 현재 수치들로 예측되는 잠재적 건강 위험
4. **생활 습관 개선 조언**:
   - 식이요법 권장사항
   - 운동 권장사항
   - 생활 습관 개선점
5. **추가 검사 권고**: 필요하다면 추가로 받아야 할 검사
6. **다음 검진 시기**: 권장되는 다음 검진 시기

답변은 이해하기 쉽게 한국어로 작성해주세요. 의학적 용어는 쉬운 설명을 함께 제공해주세요.

주의: 이 조언은 참고용이며, 정확한 진단과 치료는 반드시 의료 전문가와 상담하세요.`;
}

export function clearHealthDataCache(): void {
  cachedPodUrl = null;
}
