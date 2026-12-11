import type { ApplicationFormData } from '../types/form';

export const GOOGLE_SHEETS_WEBHOOK_URL =
  import.meta.env.VITE_GOOGLE_SHEETS_WEBHOOK_URL ||
  'https://script.google.com/macros/s/AKfycbzzuBFaoD6-gyrTvQtyIoATLxdDzOBT-x43_XxkBCsLwz1Y5ZbVu78k1UlKPdV4DINtIQ/exec';

export const CALENDLY_REDIRECT_URL =
  'https://calendly.com/monkhoodlife/mastercoach-1-1-with-rahul-sir?month=2026-12';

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

/**
 * Prevents anonymous ghost rows in Google Sheets: live in-progress tracking
 * only starts once the applicant enters a real name (2+ chars) and valid phone (10+ digits).
 */
export function hasValidContactInfo(data: ApplicationFormData): boolean {
  const nameValid = data.fullName.trim().length >= 2;
  const phoneDigits = data.phone.replace(/\D/g, '');
  const phoneValid = phoneDigits.length >= 10 && phoneDigits.length <= 15;
  return nameValid && phoneValid;
}

export function hasMeaningfulText(value: string): boolean {
  return /[a-zA-Z0-9\u0900-\u097F]{2,}/.test(value.trim());
}

export function countFilledFields(data: ApplicationFormData): number {
  const phoneDigits = data.phone.replace(/\D/g, '');
  return [
    data.fullName.trim().length >= 2,
    phoneDigits.length >= 10 && phoneDigits.length <= 15,
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email.trim()),
    Boolean(data.q1_describes_you),
    hasMeaningfulText(data.q2_why_become_coach),
    hasMeaningfulText(data.q3_why_can_become_coach),
    hasMeaningfulText(data.q4_biggest_obstacle),
    /\d/.test(data.q5_monthly_income.trim()),
    Boolean(data.q6_desired_income),
    hasMeaningfulText(data.q7_business_description),
    hasMeaningfulText(data.q8_why_now),
    data.q9_interest_rate !== null,
    hasMeaningfulText(data.q10_why_consider_you),
    Boolean(data.q11_start_career_path),
    Boolean(data.q12_phone_call_promise),
    Boolean(data.q13_investment_willingness),
    Boolean(data.q14_financial_resources),
  ].filter(Boolean).length;
}

let liveSyncCapabilityPromise: Promise<boolean> | null = null;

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
    progress: status === 'Submitted' ? '17 / 17' : `${filledCount} / 17`,
    timestamp: new Date().toISOString(),
    fullName: data.fullName.trim(),
    phone: data.phone.trim(),
    email: data.email.trim(),
    q1_describes_you: data.q1_describes_you,
    q2_why_become_coach: data.q2_why_become_coach.trim(),
    q3_why_can_become_coach: data.q3_why_can_become_coach.trim(),
    q4_biggest_obstacle: data.q4_biggest_obstacle.trim(),
    q5_monthly_income: data.q5_monthly_income.trim(),
    q6_desired_income: data.q6_desired_income,
    q7_business_description: data.q7_business_description.trim(),
    q8_why_now: data.q8_why_now.trim(),
    q9_interest_rate: data.q9_interest_rate,
    q10_why_consider_you: data.q10_why_consider_you.trim(),
    q11_start_career_path: data.q11_start_career_path,
    q12_phone_call_promise: data.q12_phone_call_promise,
    q13_investment_willingness: data.q13_investment_willingness,
    q14_financial_resources: data.q14_financial_resources,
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

  // Primary: CORS simple POST (text/plain avoids preflight & lets us verify HTTP 200 delivery)
  try {
    const res = await fetch(url, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      keepalive: true,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: serialized,
    });
    if (res.ok) {
      return true;
    }
  } catch {
    // Fall through to no-cors fallback for restrictive in-app WebViews
  }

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
