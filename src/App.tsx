import { type FormEvent, useEffect, useRef, useState } from 'react';
import { AlertCircle } from 'lucide-react';
import { Banner } from './components/Banner';
import { RadioGroup } from './components/RadioGroup';
import { RatingScale } from './components/RatingScale';
import { ThankYouPage } from './components/ThankYouPage';
import {
  type ApplicationFormData,
  type FormErrors,
  type FormFieldKey,
  INITIAL_FORM_DATA,
} from './types/form';
import {
  checkLiveSyncSupport,
  clearDraftId,
  countFilledFields,
  dispatchToGoogleSheets,
  getOrCreateDraftId,
  sendBeaconToGoogleSheets,
} from './utils/sheetsSync';

export default function App() {
  const [formData, setFormData] = useState<ApplicationFormData>(() => {
    try {
      const savedDraft = localStorage.getItem('monkhood_form_draft');
      if (savedDraft) {
        return { ...INITIAL_FORM_DATA, ...JSON.parse(savedDraft) };
      }
    } catch {
      // Ignore malformed draft
    }
    return INITIAL_FORM_DATA;
  });

  const [errors, setErrors] = useState<FormErrors>({});
  const [submittedApplicantName, setSubmittedApplicantName] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const draftIdRef = useRef<string>(getOrCreateDraftId());
  const liveSyncSupportedRef = useRef<boolean>(false);
  const lastSyncedSnapshotRef = useRef<string>('');
  const liveSyncTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latestFormDataRef = useRef<ApplicationFormData>(formData);
  const hasSubmittedRef = useRef<boolean>(false);
  const pendingFinalSyncRef = useRef<{
    data: ApplicationFormData;
    submissionId: string;
    serialNumber: number;
  } | null>(null);

  useEffect(() => {
    latestFormDataRef.current = formData;
  }, [formData]);

  useEffect(() => {
    if (submittedApplicantName !== null) return;
    try {
      localStorage.setItem('monkhood_form_draft', JSON.stringify(formData));
    } catch {
      // Ignore storage quota errors
    }
  }, [formData, submittedApplicantName]);

  // Detect whether the deployed Apps Script supports v2 live row upserts
  useEffect(() => {
    let active = true;
    checkLiveSyncSupport().then((supported) => {
      if (active) {
        liveSyncSupportedRef.current = supported;
      }
    });
    return () => {
      active = false;
    };
  }, []);

  // Debounced real-time sync while an applicant is filling out the form
  useEffect(() => {
    if (submittedApplicantName !== null || hasSubmittedRef.current) return;

    const filledCount = countFilledFields(formData);
    if (filledCount === 0) return;

    const snapshot = JSON.stringify(formData);
    if (snapshot === lastSyncedSnapshotRef.current) return;

    if (liveSyncTimerRef.current) {
      clearTimeout(liveSyncTimerRef.current);
    }

    liveSyncTimerRef.current = setTimeout(async () => {
      if (hasSubmittedRef.current) return;

      const supported = liveSyncSupportedRef.current || (await checkLiveSyncSupport());
      liveSyncSupportedRef.current = supported;
      if (!supported) return;

      const currentData = latestFormDataRef.current;
      const currentSnapshot = JSON.stringify(currentData);
      if (currentSnapshot === lastSyncedSnapshotRef.current) return;

      lastSyncedSnapshotRef.current = currentSnapshot;
      await dispatchToGoogleSheets(currentData, draftIdRef.current, 'Filling Form...');
    }, 1500);

    return () => {
      if (liveSyncTimerRef.current) {
        clearTimeout(liveSyncTimerRef.current);
      }
    };
  }, [formData, submittedApplicantName]);

  // Flush unsynced partial answers or any in-flight final submission if the user closes/switches apps
  useEffect(() => {
    const flushOnLeave = () => {
      // Safety net: if the final Submitted POST is still in-flight when user closes browser, fire beacon
      if (pendingFinalSyncRef.current) {
        const pending = pendingFinalSyncRef.current;
        sendBeaconToGoogleSheets(
          pending.data,
          pending.submissionId,
          'Submitted',
          pending.serialNumber
        );
        return;
      }

      if (hasSubmittedRef.current || !liveSyncSupportedRef.current) return;

      const currentData = latestFormDataRef.current;
      if (countFilledFields(currentData) === 0) return;

      const currentSnapshot = JSON.stringify(currentData);
      if (currentSnapshot === lastSyncedSnapshotRef.current) return;

      lastSyncedSnapshotRef.current = currentSnapshot;
      sendBeaconToGoogleSheets(currentData, draftIdRef.current, 'Filling Form...');
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushOnLeave();
      }
    };

    window.addEventListener('pagehide', flushOnLeave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushOnLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const updateField = <K extends FormFieldKey>(
    field: K,
    value: ApplicationFormData[K]
  ) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const validateForm = (): boolean => {
    const nextErrors: FormErrors = {};

    if (!formData.fullName.trim()) {
      nextErrors.fullName = 'Please enter your full name';
    }

    if (!formData.phone.trim()) {
      nextErrors.phone = 'Please enter your phone number';
    }

    if (!formData.email.trim()) {
      nextErrors.email = 'Please enter your email address';
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
      nextErrors.email = 'Please provide a valid email address';
    }

    if (!formData.q1_describes_you) {
      nextErrors.q1_describes_you = 'Please choose one option';
    }

    if (!formData.q2_why_become_coach.trim()) {
      nextErrors.q2_why_become_coach = 'Please answer this question';
    }

    if (!formData.q3_why_can_become_coach.trim()) {
      nextErrors.q3_why_can_become_coach = 'Please answer this question';
    }

    if (!formData.q4_biggest_obstacle.trim()) {
      nextErrors.q4_biggest_obstacle = 'Please describe your biggest obstacle';
    }

    if (!formData.q5_monthly_income.trim()) {
      nextErrors.q5_monthly_income = 'Please write your monthly income in numbers';
    }

    if (!formData.q6_desired_income) {
      nextErrors.q6_desired_income = 'Please select your desired monthly income';
    }

    if (!formData.q7_business_description.trim()) {
      nextErrors.q7_business_description = 'Please describe your business or work';
    }

    if (!formData.q8_why_now.trim()) {
      nextErrors.q8_why_now = 'Please share why now is the right time';
    }

    if (formData.q9_interest_rate === null) {
      nextErrors.q9_interest_rate =
        'Please rate your interest on a scale from 1 to 10';
    }

    if (!formData.q10_why_consider_you.trim()) {
      nextErrors.q10_why_consider_you =
        'Please describe why we should consider you';
    }

    if (!formData.q11_start_career_path) {
      nextErrors.q11_start_career_path =
        'Please select your coaching career plan';
    }

    if (!formData.q12_phone_call_promise) {
      nextErrors.q12_phone_call_promise = 'Please indicate your commitment';
    }

    if (!formData.q13_investment_willingness) {
      nextErrors.q13_investment_willingness =
        'Please select your investment range';
    }

    if (!formData.q14_financial_resources) {
      nextErrors.q14_financial_resources =
        'Please select your financial resources stage';
    }

    setErrors(nextErrors);

    const errorKeys = Object.keys(nextErrors);
    if (errorKeys.length > 0) {
      const firstErrorEl = document.getElementById(`field-${errorKeys[0]}`);
      if (firstErrorEl) {
        firstErrorEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      return false;
    }

    return true;
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (hasSubmittedRef.current || !validateForm()) {
      return;
    }

    if (liveSyncTimerRef.current) {
      clearTimeout(liveSyncTimerRef.current);
    }

    hasSubmittedRef.current = true;

    const finalData: ApplicationFormData = { ...formData };
    const applicantName = finalData.fullName.trim();
    const submissionId = draftIdRef.current;

    let serialNumber = 1;
    try {
      const existing = JSON.parse(
        localStorage.getItem('monkhood_submissions') || '[]'
      );
      serialNumber = existing.length + 1;
      const entry = {
        serialNumber,
        ...finalData,
        id: submissionId,
        submittedAt: new Date().toISOString(),
      };
      existing.unshift(entry);
      localStorage.setItem('monkhood_submissions', JSON.stringify(existing));
      localStorage.removeItem('monkhood_form_draft');
      clearDraftId();
    } catch {
      // Ignore storage errors
    }

    // Track in-flight submission and dispatch immediately in background with keepalive + retry
    pendingFinalSyncRef.current = {
      data: finalData,
      submissionId,
      serialNumber,
    };

    dispatchToGoogleSheets(finalData, submissionId, 'Submitted', serialNumber)
      .then((ok) => {
        if (!ok) {
          return dispatchToGoogleSheets(
            finalData,
            submissionId,
            'Submitted',
            serialNumber
          );
        }
        return true;
      })
      .catch(() => {
        sendBeaconToGoogleSheets(
          finalData,
          submissionId,
          'Submitted',
          serialNumber
        );
      })
      .finally(() => {
        pendingFinalSyncRef.current = null;
      });

    // Instant transition to the personalized Thank You page (zero waiting!)
    setSubmittedApplicantName(applicantName);
    setFormData(INITIAL_FORM_DATA);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  };

  // text-base (16px) on mobile prevents iOS Safari auto-zoom when tapping inputs
  const inputClass = (hasError: boolean) =>
    `w-full min-h-[48px] px-3.5 sm:px-4 py-3 rounded-xl bg-white border text-neutral-900 text-base focus:outline-none transition-colors ${
      hasError
        ? 'border-red-500 ring-1 ring-red-500'
        : 'border-neutral-300 focus:border-amber-600 focus:ring-1 focus:ring-amber-500'
    }`;

  const textareaClass = (hasError: boolean) =>
    `w-full px-3.5 sm:px-4 py-3 rounded-xl bg-white border text-neutral-900 text-base leading-relaxed focus:outline-none resize-y transition-colors ${
      hasError
        ? 'border-red-500 ring-1 ring-red-500'
        : 'border-neutral-300 focus:border-amber-600 focus:ring-1 focus:ring-amber-500'
    }`;

  const errorCount = Object.keys(errors).length;

  return (
    <div className="min-h-dvh w-full overflow-x-hidden bg-white text-neutral-900 flex flex-col selection:bg-amber-500 selection:text-white">
      <Banner />

      <main className="flex-1 max-w-3xl w-full mx-auto px-3 sm:px-6 pt-3 sm:pt-4 pb-8 sm:pb-12">
        {submittedApplicantName !== null ? (
          <ThankYouPage applicantName={submittedApplicantName} />
        ) : (
          <form
            ref={formRef}
            onSubmit={handleSubmit}
            noValidate
            className="space-y-5 sm:space-y-7 bg-white border border-neutral-200 rounded-2xl p-4 sm:p-8 shadow-sm"
          >
            {/* Full Name */}
            <div id="field-fullName" className="space-y-1.5">
              <label
                htmlFor="fullName"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Full Name <span className="text-red-600 font-bold">*</span>
              </label>
              <input
                type="text"
                id="fullName"
                autoComplete="name"
                autoCapitalize="words"
                enterKeyHint="next"
                value={formData.fullName}
                onChange={(e) => updateField('fullName', e.target.value)}
                className={inputClass(Boolean(errors.fullName))}
              />
              {errors.fullName && (
                <p className="text-xs text-red-600 font-medium">{errors.fullName}</p>
              )}
            </div>

            {/* Phone Number */}
            <div id="field-phone" className="space-y-1.5">
              <label
                htmlFor="phone"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Phone Number <span className="text-red-600 font-bold">*</span>
              </label>
              <input
                type="tel"
                id="phone"
                inputMode="tel"
                autoComplete="tel"
                enterKeyHint="next"
                value={formData.phone}
                onChange={(e) => updateField('phone', e.target.value)}
                className={inputClass(Boolean(errors.phone))}
              />
              {errors.phone && (
                <p className="text-xs text-red-600 font-medium">{errors.phone}</p>
              )}
            </div>

            {/* Email */}
            <div id="field-email" className="space-y-1.5">
              <label
                htmlFor="email"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Email <span className="text-red-600 font-bold">*</span>
              </label>
              <input
                type="email"
                id="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="next"
                value={formData.email}
                onChange={(e) => updateField('email', e.target.value)}
                className={inputClass(Boolean(errors.email))}
              />
              {errors.email && (
                <p className="text-xs text-red-600 font-medium">{errors.email}</p>
              )}
            </div>

            {/* Q1 */}
            <div id="field-q1_describes_you" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900">
                Q1: What Describes you best?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q1_describes_you"
                value={formData.q1_describes_you}
                onChange={(val) => updateField('q1_describes_you', val)}
                error={errors.q1_describes_you}
                columns={2}
                options={['Already Coach', 'Aspiring To Be Coach']}
              />
            </div>

            {/* Q2 */}
            <div id="field-q2_why_become_coach" className="space-y-2">
              <label
                htmlFor="q2_why_become_coach"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q2: Why Do You want to Become a Coach?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q2_why_become_coach"
                rows={3}
                value={formData.q2_why_become_coach}
                onChange={(e) => updateField('q2_why_become_coach', e.target.value)}
                className={textareaClass(Boolean(errors.q2_why_become_coach))}
              />
              {errors.q2_why_become_coach && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q2_why_become_coach}
                </p>
              )}
            </div>

            {/* Q3 */}
            <div id="field-q3_why_can_become_coach" className="space-y-2">
              <label
                htmlFor="q3_why_can_become_coach"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q3: Why Do You think You can become a Coach?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q3_why_can_become_coach"
                rows={3}
                value={formData.q3_why_can_become_coach}
                onChange={(e) =>
                  updateField('q3_why_can_become_coach', e.target.value)
                }
                className={textareaClass(Boolean(errors.q3_why_can_become_coach))}
              />
              {errors.q3_why_can_become_coach && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q3_why_can_become_coach}
                </p>
              )}
            </div>

            {/* Q4 */}
            <div id="field-q4_biggest_obstacle" className="space-y-2">
              <label
                htmlFor="q4_biggest_obstacle"
                className="block text-sm sm:text-base font-semibold text-neutral-900 leading-snug"
              >
                Q4: Whats the #1 Single biggest obstacle holding back right now from
                reaching your growth goals?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q4_biggest_obstacle"
                rows={4}
                value={formData.q4_biggest_obstacle}
                onChange={(e) => updateField('q4_biggest_obstacle', e.target.value)}
                className={textareaClass(Boolean(errors.q4_biggest_obstacle))}
              />
              {errors.q4_biggest_obstacle && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q4_biggest_obstacle}
                </p>
              )}
            </div>

            {/* Q5 */}
            <div id="field-q5_monthly_income" className="space-y-2">
              <label
                htmlFor="q5_monthly_income"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q5: What is your MONTHLY Income? (Write it in numbers){' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <input
                type="text"
                id="q5_monthly_income"
                inputMode="numeric"
                enterKeyHint="next"
                value={formData.q5_monthly_income}
                onChange={(e) => updateField('q5_monthly_income', e.target.value)}
                className={inputClass(Boolean(errors.q5_monthly_income))}
              />
              {errors.q5_monthly_income && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q5_monthly_income}
                </p>
              )}
            </div>

            {/* Q-6 */}
            <div id="field-q6_desired_income" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900">
                Q-6 What is your desired Monthly Income?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q6_desired_income"
                value={formData.q6_desired_income}
                onChange={(val) => updateField('q6_desired_income', val)}
                error={errors.q6_desired_income}
                columns={1}
                options={[
                  '50k - 1 Lakh',
                  '1 Lakh - 2 Lakh',
                  '2 Lakh - 5 Lakh',
                  '5 Lakh - 10 Lakh',
                ]}
              />
            </div>

            {/* Q-7 */}
            <div id="field-q7_business_description" className="space-y-2">
              <label
                htmlFor="q7_business_description"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q-7: Briefly Describe Your Business/work, What Do You Sell, To Whom
                &amp; At What Price Point?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q7_business_description"
                rows={3}
                value={formData.q7_business_description}
                onChange={(e) =>
                  updateField('q7_business_description', e.target.value)
                }
                className={textareaClass(Boolean(errors.q7_business_description))}
              />
              {errors.q7_business_description && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q7_business_description}
                </p>
              )}
            </div>

            {/* Q-8 */}
            <div id="field-q8_why_now" className="space-y-2">
              <label
                htmlFor="q8_why_now"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q-8: Why is now a good time to get involved in the coaching
                industry &amp; scale your coaching business?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q8_why_now"
                rows={3}
                value={formData.q8_why_now}
                onChange={(e) => updateField('q8_why_now', e.target.value)}
                className={textareaClass(Boolean(errors.q8_why_now))}
              />
              {errors.q8_why_now && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q8_why_now}
                </p>
              )}
            </div>

            {/* Q-9 */}
            <div id="field-q9_interest_rate" className="space-y-2.5">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900 leading-snug">
                Q-9: On A Rate From 1 To 10 (Where 1 Being Not Interested &amp; 10
                Being Very Interested), How Much Interested Are You to Become a
                Certified Life Coach?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RatingScale
                id="rating-input-q9"
                value={formData.q9_interest_rate}
                onChange={(val) => updateField('q9_interest_rate', val)}
                error={errors.q9_interest_rate}
              />
            </div>

            {/* Q-10 */}
            <div id="field-q10_why_consider_you" className="space-y-2">
              <label
                htmlFor="q10_why_consider_you"
                className="block text-sm sm:text-base font-semibold text-neutral-900"
              >
                Q-10: Briefly Describe Why Do You Want Us To Consider You To Be A
                Part Of This Limited Selection?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <textarea
                id="q10_why_consider_you"
                rows={3}
                value={formData.q10_why_consider_you}
                onChange={(e) => updateField('q10_why_consider_you', e.target.value)}
                className={textareaClass(Boolean(errors.q10_why_consider_you))}
              />
              {errors.q10_why_consider_you && (
                <p className="text-xs text-red-600 font-medium">
                  {errors.q10_why_consider_you}
                </p>
              )}
            </div>

            {/* Q-11 */}
            <div id="field-q11_start_career_path" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900">
                Q-11: How Do You want to Start your coaching career?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q11_start_career_path"
                value={formData.q11_start_career_path}
                onChange={(val) => updateField('q11_start_career_path', val)}
                error={errors.q11_start_career_path}
                columns={1}
                options={[
                  'Part Time Side Hustle',
                  'Full Time Thriving Career',
                  'Use Coaching Skills in my existing Business/Career',
                ]}
              />
            </div>

            {/* Q-12 */}
            <div id="field-q12_phone_call_promise" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900">
                Q-12: So, do you promise if you qualify for the one-on-one Zoom
                call, will you show up at a desired time?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q12_phone_call_promise"
                value={formData.q12_phone_call_promise}
                onChange={(val) => updateField('q12_phone_call_promise', val)}
                error={errors.q12_phone_call_promise}
                columns={1}
                options={['Yes', 'No']}
              />
            </div>

            {/* Q-13 */}
            <div id="field-q13_investment_willingness" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900 leading-snug">
                Q-13 Finally, If you get selected to work one-on-one with Mr.
                Rahul Dongre and his team, How Much Are You Willing to Invest in
                Your Complete Coaching Journey to Become a Certified Coach?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q13_investment_willingness"
                value={formData.q13_investment_willingness}
                onChange={(val) => updateField('q13_investment_willingness', val)}
                error={errors.q13_investment_willingness}
                columns={1}
                options={[
                  '50k - 1Lakh',
                  '1Lakh - 1.5Lakh',
                  'Money is not an Issue',
                ]}
              />
            </div>

            {/* Q-14 */}
            <div id="field-q14_financial_resources" className="space-y-2">
              <label className="block text-sm sm:text-base font-semibold text-neutral-900">
                Q-14 What Describes You The Best?{' '}
                <span className="text-red-600 font-bold">*</span>
              </label>
              <RadioGroup
                name="q14_financial_resources"
                value={formData.q14_financial_resources}
                onChange={(val) => updateField('q14_financial_resources', val)}
                error={errors.q14_financial_resources}
                columns={1}
                options={[
                  '1) I have financial resources to invest in becoming a coach right now.',
                  '2) I have ability to generate financial resources to invest in becoming a coach.',
                  "3) I don't have financial resources to invest in becoming a coach anytime soon.",
                ]}
              />
            </div>

            {/* Validation Summary */}
            {errorCount > 0 && (
              <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-700 text-sm flex items-center gap-3">
                <AlertCircle className="w-5 h-5 flex-shrink-0 text-red-600" />
                <span>
                  Please answer all compulsory questions ({errorCount} remaining)
                  before submitting.
                </span>
              </div>
            )}

            {/* Submit Row */}
            <div className="pt-5 sm:pt-6 border-t border-neutral-200 flex flex-col sm:flex-row items-center gap-3">
              <button
                type="submit"
                id="submit-btn"
                className="w-full sm:w-auto min-w-[220px] min-h-[52px] px-8 py-3.5 rounded-xl font-bold text-base transition-all duration-150 flex items-center justify-center gap-2 shadow-sm cursor-pointer whitespace-nowrap shrink-0 bg-amber-500 hover:bg-amber-400 text-neutral-950 shadow-amber-500/10 active:scale-[0.98]"
              >
                <span>Submit</span>
              </button>
            </div>
          </form>
        )}
      </main>

      <footer className="w-full py-7 pb-[max(1.75rem,env(safe-area-inset-bottom))] text-center text-xs text-neutral-500 border-t border-neutral-200 bg-white">
        <div className="max-w-3xl mx-auto px-4">
          <div className="flex items-center justify-center">
            <span>© Monkhood. All Rights Reserved. Private &amp; Confidential.</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
