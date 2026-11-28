import Link from "next/link";
import { ArrowLeft, Clock, ShieldCheck, HelpCircle } from "lucide-react";

export default function AboutEstimatesPage() {
  return (
    <div className="min-h-screen bg-[#F1F7F5] py-12 px-6">
      <div className="max-w-3xl mx-auto bg-white rounded-2xl shadow-sm border border-[#D1E5DE] p-8">
        <Link
          href="/"
          className="inline-flex items-center text-sm font-medium text-teal-800 hover:underline mb-6"
        >
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Home
        </Link>

        <h1 className="text-3xl font-extrabold text-teal-950 mb-4">
          How HospitalFlow Calculates Waiting Times
        </h1>
        <p className="text-teal-900/80 mb-8 leading-relaxed">
          The money of this app is trust. Every estimate displayed to patients is grounded in observed service capacity, never arbitrary guesswork.
        </p>

        <div className="space-y-6 text-sm text-teal-900/80 leading-relaxed">
          <section className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
            <h2 className="font-bold text-teal-900 text-base mb-2 flex items-center">
              <Clock className="w-5 h-5 mr-2 text-teal-700" />
              1. Observed Median Service Baseline
            </h2>
            <p>
              We continuously measure the duration of the last 30 completed consultations and diagnostic procedures in each department. Using the mathematical median protects the estimate from rare outliers and delays.
            </p>
          </section>

          <section className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
            <h2 className="font-bold text-teal-900 text-base mb-2 flex items-center">
              <ShieldCheck className="w-5 h-5 mr-2 text-teal-700" />
              2. Real-Time Active Counter Scheduling
            </h2>
            <p>
              When a department has multiple open counters, HospitalFlow simulates patient progression to whichever doctor or desk finishes first. If a desk opens or closes, all waiting estimates update immediately.
            </p>
          </section>

          <section className="p-4 bg-teal-50/50 rounded-xl border border-teal-100">
            <h2 className="font-bold text-teal-900 text-base mb-2 flex items-center">
              <HelpCircle className="w-5 h-5 mr-2 text-teal-700" />
              3. Honest Uncertainty Indicators
            </h2>
            <ul className="list-disc pl-5 space-y-2 mt-2">
              <li><strong>Approximate:</strong> Every wait time is clearly labelled as an estimate.</li>
              <li><strong>Unavailable:</strong> If all counters in a department are closed, we show "Unavailable" rather than a misleading zero.</li>
              <li><strong>Stale marker:</strong> If network or recomputation encounters an issue, the estimate shows a stale badge with its exact age.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}
