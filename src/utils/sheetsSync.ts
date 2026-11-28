import type { ApplicationFormData } from '../types/form';

export const GOOGLE_SHEETS_WEBHOOK_URL =
  import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbzzuBFaoD6-gyrTvQtyIoATLxdDzOBT-x43_XxkBCsLwz1Y5ZbVu78k1UlKPdV4DINtIQ/exec';

export type SyncStatus = 'Filling Form...' | 'Submitted';

const DRAFT_ID_STORAGE_KEY = 'monkhood_draft_id';

export function getWebhookUrl(): string {
  if (GOOGLE_SHEETS_WEBHOOK_URL && GOOGLE_SHEETS_WEBHOOK_URL.trim().startsWith('http')) {
    return GOOGLE_SHEETS_WEBHOOK_URL.trim();
  }
  try {
    const saved = localStorage.getItem('monkhood_webhook_url');
    if (saved && saved.trim().startsWith('http')) {
      return saved.trim();
    }
  } catch {
    // Ignore storage read errors
  }
  return '';
}

export function generateSubmissionId(): string {
  return `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function getOrCreateDraftId(): string {
  try {
    const existing = localStorage.getItem(DRAFT_ID_STORAGE_KEY);
    if (existing && existing.trim()) {
      return existing.trim();
    }
    const created = generateSubmissionId();
    localStorage.setItem(DRAFT_ID_STORAGE_KEY, created);
    return created;
  } catch {
    return generateSubmissionId();
  }
}

export function clearDraftId(): void {
  try {
    localStorage.removeItem(DRAFT_ID_STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}

export function countFilledFields(data: ApplicationFormData): number {
  return [
    Boolean(data.fullName.trim()),
    Boolean(data.phone.trim()),
    Boolean(data.email.trim()),
    Boolean(data.q1_describes_you),
    Boolean(data.q2_why_become_coach.trim()),
    Boolean(data.q3_why_can_become_coach.trim()),
    Boolean(data.q4_biggest_obstacle.trim()),
    Boolean(data.q5_monthly_income.trim()),
    Boolean(data.q6_desired_income),
    Boolean(data.q7_business_description.trim()),
    Boolean(data.q8_why_now.trim()),
    data.q9_interest_rate !== null,
    Boolean(data.q10_why_consider_you.trim()),
    Boolean(data.q11_start_career_path),
    Boolean(data.q12_phone_call_promise),
    Boolean(data.q13_investment_willingness),
    Boolean(data.q14_financial_resources),
  ].filter(Boolean).length;
}

let liveSyncCapabilityPromise: Promise<boolean> | null = null;

/**
 * Checks whether the deployed Google Apps Script Web App supports v2 live row upserts.
 * Prevents an older v1 script (which ignores duplicate submissionIds) from blocking final submits.
 */
export function checkLiveSyncSupport(): Promise<boolean> {
  if (liveSyncCapabilityPromise) {
    return liveSyncCapabilityPromise;
  }

  const url = getWebhookUrl();
  if (!url) {
    liveSyncCapabilityPromise = Promise.resolve(false);
    return liveSyncCapabilityPromise;
  }

  liveSyncCapabilityPromise = fetch(url, { method: 'GET', redirect: 'follow' })
    .then(async (res) => {
      if (!res.ok) return false;
      const json = await res.json();
      return Boolean(json && json.supportsLiveSync === true);
    })
    .catch(() => false);

  return liveSyncCapabilityPromise;
}

function buildPayload(
  data: ApplicationFormData,
  submissionId: string,
  status: SyncStatus,
  serialNumber?: number
): string {
  const filledCount = countFilledFields(data);
  return JSON.stringify({
    submissionId,
    serialNumber: serialNumber || 1,
    status,
    progress: `${filledCount} / 17`,
    timestamp: new Date().toISOString(),
    ...data,
  });
}

export async function dispatchToGoogleSheets(
  data: ApplicationFormData,
  submissionId: string,
  status: SyncStatus = 'Submitted',
  serialNumber?: number
): Promise<boolean> {
  const url = getWebhookUrl();
  if (!url) {
    return false;
  }

  const serialized = buildPayload(data, submissionId, status, serialNumber);

  try {
    await fetch(url, {
      method: 'POST',
      mode: 'no-cors',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: serialized,
    });
    return true;
  } catch (err) {
    console.warn('Google Sheets fetch error, falling back to sendBeacon:', err);
    return sendBeaconToGoogleSheets(data, submissionId, status, serialNumber);
  }
}

export function sendBeaconToGoogleSheets(
  data: ApplicationFormData,
  submissionId: string,
  status: SyncStatus = 'Filling Form...',
  serialNumber?: number
): boolean {
  const url = getWebhookUrl();
  if (!url) {
    return false;
  }

  try {
    if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
      const serialized = buildPayload(data, submissionId, status, serialNumber);
      const blob = new Blob([serialized], { type: 'text/plain;charset=utf-8' });
      return navigator.sendBeacon(url, blob);
    }
  } catch {
    // Ignore beacon errors
  }

  return false;
}
