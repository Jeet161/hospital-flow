import Link from "next/link";
import TokenSearchWidget from "@/components/queue/TokenSearchWidget";
import LiveQueueDashboard from "@/components/queue/LiveQueueDashboard";
import {
  ShieldCheck,
  Clock,
  ArrowRight,
  Users,
  Activity,
  Sliders,
  Calendar,
  CheckCircle2,
  Lock,
  Smartphone,
  Eye,
  Building2,
  Sparkles,
} from "lucide-react";

export default function OpeningPaperPage() {
  return (
    <div className="min-h-screen bg-[#F1F7F5] flex flex-col justify-between">
      {/* Top Navbar */}
      <header className="border-b border-[#D1E5DE] bg-white/90 backdrop-blur sticky top-0 z-40 px-6 py-4 flex items-center justify-between shadow-sm">
        <div className="flex items-center space-x-3">
          <div className="w-10 h-10 rounded-xl bg-teal-800 text-white flex items-center justify-center font-black text-xl shadow-sm">
            HF
          </div>
          <div>
            <span className="text-xl font-extrabold text-teal-950 leading-tight block">
              HospitalFlow
            </span>
            <span className="text-[11px] font-semibold text-teal-800 tracking-wide block">
              System Architecture & Patient Flow Portal
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <Link
            href="/about-estimates"
            className="hidden sm:inline-block text-xs font-semibold text-teal-800 hover:underline"
          >
            Wait Time Math
          </Link>
          <Link
            href="/patient-booking"
            className="px-4 py-2 text-xs font-bold text-white bg-teal-800 hover:bg-teal-900 rounded-xl transition shadow-sm flex items-center space-x-1.5"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span>Book Patient Token</span>
          </Link>
          <Link
            href="/login"
            className="px-4 py-2 text-xs font-bold text-teal-900 bg-white border border-teal-300 hover:bg-teal-50 rounded-xl transition flex items-center space-x-1.5"
          >
            <Lock className="w-3.5 h-3.5" />
            <span>Staff Login</span>
          </Link>
        </div>
      </header>

      {/* Hero Opening Paper Document */}
      <main className="max-w-5xl mx-auto px-6 py-12 space-y-16">
        {/* Paper Title Banner */}
        <section className="text-center space-y-4 max-w-3xl mx-auto">
          <div className="inline-flex items-center space-x-2 px-3 py-1 bg-teal-100 text-teal-900 rounded-full text-xs font-bold">
            <Sparkles className="w-3.5 h-3.5 text-teal-700" />
            <span>HospitalFlow Clinical System Specification</span>
          </div>

          <h1 className="text-4xl sm:text-5xl font-black text-teal-950 tracking-tight leading-tight">
            One Visit ID. One Token Per Department.<br />
            <span className="text-teal-800">A Wait Time Patients Can Trust.</span>
          </h1>

          <p className="text-sm sm:text-base text-teal-900/80 leading-relaxed font-medium">
            Hospital queues break down because departments operate as blind silos.
            HospitalFlow synchronizes Registration, Consultation, Laboratory, Pharmacy, and Checkout onto one unified source of truth.
          </p>
        </section>

        {/* Live Token Status Tracker Widget */}
        <section>
          <TokenSearchWidget />
        </section>

        {/* Live Dynamic Hospital Queue & Patient Flow Dashboard */}
        <LiveQueueDashboard />

        {/* Feature Cards Grid: Patient vs Staff */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {/* Patient Experience Card */}
          <div className="bg-white rounded-3xl p-8 border border-[#D1E5DE] shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 bg-teal-50 text-teal-800 rounded-2xl flex items-center justify-center font-bold">
                <Smartphone className="w-6 h-6" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                  For Arriving & Booking Patients
                </span>
                <h2 className="text-2xl font-black text-teal-950 mt-1">
                  Zero-Friction Token Booking & Live Tracker
                </h2>
              </div>

              <ul className="space-y-3 text-xs sm:text-sm text-teal-900/80 font-medium">
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-teal-700 flex-shrink-0 mt-0.5" />
                  <span><strong>No password or account creation required</strong> to book your place in line.</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-teal-700 flex-shrink-0 mt-0.5" />
                  <span><strong>Instant Personal Account:</strong> Booking automatically provisions your Visit ID and private cryptographic access link.</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-teal-700 flex-shrink-0 mt-0.5" />
                  <span><strong>Live Wait Tracker:</strong> See patients ahead, approximate minutes remaining, and high-visibility flashing alerts when called to a counter.</span>
                </li>
              </ul>
            </div>

            <Link
              href="/patient-booking"
              className="w-full py-3.5 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-2xl text-sm flex items-center justify-center space-x-2 shadow-sm transition group"
            >
              <span>Book Appointment & Get Token</span>
              <ArrowRight className="w-4 h-4 transition group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Staff & Admin Card */}
          <div className="bg-white rounded-3xl p-8 border border-[#D1E5DE] shadow-sm flex flex-col justify-between space-y-6">
            <div className="space-y-4">
              <div className="w-12 h-12 bg-amber-50 text-amber-800 rounded-2xl flex items-center justify-center font-bold">
                <Building2 className="w-6 h-6" />
              </div>

              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  For Doctors, Staff & Administrators
                </span>
                <h2 className="text-2xl font-black text-teal-950 mt-1">
                  Dedicated Operational Dashboards
                </h2>
              </div>

              <ul className="space-y-3 text-xs sm:text-sm text-teal-900/80 font-medium">
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span><strong>Reception Desk:</strong> Rapid patient intake, digital token creation, and printable slips with QR codes.</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span><strong>Department Desks:</strong> One-click "Call Next" with row locking, atomic hand-offs between departments, and counter toggling.</span>
                </li>
                <li className="flex items-start">
                  <CheckCircle2 className="w-4 h-4 mr-2 text-amber-700 flex-shrink-0 mt-0.5" />
                  <span><strong>Admin Operations Console:</strong> Proactive congestion ranking and live What-If simulation engine.</span>
                </li>
              </ul>
            </div>

            <Link
              href="/login"
              className="w-full py-3.5 px-4 bg-white border-2 border-teal-800 text-teal-950 hover:bg-teal-50 font-bold rounded-2xl text-sm flex items-center justify-center space-x-2 transition group"
            >
              <span>Sign In to Staff Workspace</span>
              <ArrowRight className="w-4 h-4 text-teal-800 transition group-hover:translate-x-1" />
            </Link>
          </div>
        </section>

        {/* Dashboards Directory Overview */}
        <section className="bg-white rounded-3xl p-8 border border-[#D1E5DE] shadow-sm space-y-6">
          <div className="border-b border-teal-100 pb-4">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
              Role-Based Dashboard Directory
            </span>
            <h3 className="text-xl font-black text-teal-950 mt-1">
              Everyone Gets a Tailored Dashboard
            </h3>
            <p className="text-xs text-teal-900/70">
              Select any role below to view or access its dedicated control screen:
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Patient Dashboard Box */}
            <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-200 flex flex-col justify-between space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-200 text-teal-900">
                  Public • No Login
                </span>
                <h4 className="font-bold text-teal-950 text-base mt-2">Patient Dashboard</h4>
                <p className="text-xs text-teal-900/70 mt-1">
                  Real-time wait estimate, patients ahead, counter callouts, and 5-stage visit timeline.
                </p>
              </div>
              <Link
                href="/patient-booking"
                className="text-xs font-bold text-teal-800 hover:underline flex items-center"
              >
                Book & Open Tracker &rarr;
              </Link>
            </div>

            {/* Reception Dashboard Box */}
            <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-200 flex flex-col justify-between space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                  Reception Staff
                </span>
                <h4 className="font-bold text-teal-950 text-base mt-2">Reception Desk</h4>
                <p className="text-xs text-teal-900/70 mt-1">
                  Arriving patient intake, first department token generation, and thermal slip printing.
                </p>
              </div>
              <Link
                href="/reception"
                className="text-xs font-bold text-teal-800 hover:underline flex items-center"
              >
                Go to Reception Desk &rarr;
              </Link>
            </div>

            {/* Department Desk Box */}
            <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-200 flex flex-col justify-between space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-teal-200 text-teal-900">
                  Doctors & Clinicians
                </span>
                <h4 className="font-bold text-teal-950 text-base mt-2">Department Desks</h4>
                <p className="text-xs text-teal-900/70 mt-1">
                  Consultation, Laboratory, Pharmacy desks with atomic Call-Next and inter-stage transfers.
                </p>
              </div>
              <Link
                href="/department/C"
                className="text-xs font-bold text-teal-800 hover:underline flex items-center"
              >
                Open Department Workspace &rarr;
              </Link>
            </div>

            {/* Admin Console Box */}
            <div className="p-5 rounded-2xl bg-teal-50/50 border border-teal-200 flex flex-col justify-between space-y-3">
              <div>
                <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900">
                  Administrators
                </span>
                <h4 className="font-bold text-teal-950 text-base mt-2">Admin Console</h4>
                <p className="text-xs text-teal-900/70 mt-1">
                  Congestion flags, What-If simulation engine, and hospital-wide throughput monitoring.
                </p>
              </div>
              <Link
                href="/admin"
                className="text-xs font-bold text-teal-800 hover:underline flex items-center"
              >
                Access Admin Dashboard &rarr;
              </Link>
            </div>
          </div>
        </section>

        {/* Mathematical Trust Guarantee */}
        <section className="bg-teal-900 text-white rounded-3xl p-8 sm:p-10 shadow-sm space-y-4">
          <div className="flex items-center space-x-2 text-teal-300 text-xs font-bold uppercase tracking-wider">
            <Clock className="w-4 h-4" />
            <span>The Currency of This Application is Trust</span>
          </div>

          <h3 className="text-2xl font-black">
            How HospitalFlow Computes Wait Estimates
          </h3>

          <p className="text-xs sm:text-sm text-teal-100/80 leading-relaxed max-w-3xl">
            Wait times are never guessed. The engine calculates the <strong>mathematical median duration</strong> of the last 30 completed consultations in that department and models dynamic scheduling across all available open desks. If all desks close, the estimate says <em>"Unavailable"</em> rather than an untruthful zero.
          </p>

          <div className="pt-2">
            <Link
              href="/about-estimates"
              className="inline-flex items-center text-xs font-bold text-teal-200 hover:text-white underline"
            >
              Read full explanation of the wait time calculation engine &rarr;
            </Link>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#D1E5DE] py-6 px-6 text-center text-xs text-teal-900/60 bg-white/50">
        HospitalFlow System Architecture • Verified Production Ready
      </footer>
    </div>
  );
}
