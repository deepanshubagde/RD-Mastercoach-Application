import { Check, Phone } from 'lucide-react';

interface ThankYouPageProps {
  applicantName: string;
}

export function ThankYouPage({ applicantName }: ThankYouPageProps) {
  const displayName = applicantName.trim() || 'Applicant';

  return (
    <section
      aria-labelledby="thank-you-heading"
      className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-10 shadow-sm"
    >
      {/* Section 1: Confirmation Header */}
      <div className="pb-5 sm:pb-6 border-b border-neutral-200 flex items-center gap-3.5 sm:gap-4">
        <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-full bg-amber-500 text-neutral-950 flex items-center justify-center shadow-sm shrink-0">
          <Check className="w-5 h-5 sm:w-6 sm:h-6 stroke-[2.75]" />
        </div>
        <div className="space-y-0.5 min-w-0">
          <p className="text-xs font-semibold text-amber-700">
            Master Coach Selection Process
          </p>
          <h1
            id="thank-you-heading"
            className="text-xl sm:text-3xl font-bold tracking-tight text-neutral-950 text-balance"
          >
            Application Received
          </h1>
        </div>
      </div>

      {/* Section 2: Personalized Greeting & Limited Selection Notice */}
      <div className="py-5 sm:py-6 border-b border-neutral-200 space-y-2.5">
        <p className="text-base sm:text-lg font-semibold text-neutral-950 break-words">
          Dear {displayName},
        </p>
        <p className="text-[15px] sm:text-base leading-relaxed text-neutral-700">
          Thank you for submitting your application. We are selecting{' '}
          <strong className="font-semibold text-neutral-950">
            very limited serious applicants
          </strong>{' '}
          for a private one-on-one session with{' '}
          <strong className="font-semibold text-neutral-950">
            Rahul Dongre Sir
          </strong>
          .
        </p>
      </div>

      {/* Section 3: Selection Process */}
      <div className="py-5 sm:py-6 border-b border-neutral-200 space-y-4">
        <h2 className="text-xs font-semibold tracking-wide text-neutral-500">
          Selection Process
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 sm:gap-8">
          <div className="space-y-1">
            <p className="text-sm font-semibold text-neutral-950">
              <span className="text-amber-700 tabular-nums mr-1.5">01.</span>
              If Selected
            </p>
            <p className="text-sm leading-relaxed text-neutral-600">
              You will receive a confirmation call from our team within{' '}
              <strong className="font-semibold text-neutral-900">
                2–3 days
              </strong>{' '}
              to book your private 1-on-1 session.
            </p>
          </div>

          <div className="space-y-1">
            <p className="text-sm font-semibold text-neutral-950">
              <span className="text-amber-700 tabular-nums mr-1.5">02.</span>
              If Not Selected
            </p>
            <p className="text-sm leading-relaxed text-neutral-600">
              Only shortlisted candidates receive a call. If you do not hear
              from us within{' '}
              <strong className="font-semibold text-neutral-900">3 days</strong>
              , your application was not selected.
            </p>
          </div>
        </div>
      </div>

      {/* Section 4: Application Status Support */}
      <div className="pt-5 sm:pt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-sm font-semibold text-neutral-950">
            Application Status Helpline
          </p>
          <p className="text-sm text-neutral-600">
            Didn&apos;t receive a call after 2–3 days? Call us to check your
            status.
          </p>
        </div>

        <a
          href="tel:8080024707"
          className="w-full sm:w-auto min-h-[48px] inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 active:scale-[0.98] text-neutral-950 font-bold text-base transition-all shadow-sm whitespace-nowrap shrink-0 tabular-nums"
        >
          <Phone className="w-4 h-4 shrink-0" />
          <span>8080024707</span>
        </a>
      </div>
    </section>
  );
}
