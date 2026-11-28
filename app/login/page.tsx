"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  User,
  AlertCircle,
  ArrowRight,
  Activity,
  Shield,
  Stethoscope,
  FlaskConical,
  UserCog,
  MonitorCheck,
} from "lucide-react";

const ROLES = [
  { key: "admin", label: "Admin", icon: UserCog, color: "from-violet-500 to-purple-600", bg: "bg-violet-50 border-violet-200 text-violet-700 hover:bg-violet-100" },
  { key: "reception", label: "Reception", icon: MonitorCheck, color: "from-sky-500 to-blue-600", bg: "bg-sky-50 border-sky-200 text-sky-700 hover:bg-sky-100" },
  { key: "doctor_consult", label: "Doctor", icon: Stethoscope, color: "from-teal-500 to-emerald-600", bg: "bg-teal-50 border-teal-200 text-teal-700 hover:bg-teal-100" },
  { key: "lab_tech", label: "Lab Tech", icon: FlaskConical, color: "from-amber-500 to-orange-600", bg: "bg-amber-50 border-amber-200 text-amber-700 hover:bg-amber-100" },
];

const STATS = [
  { label: "Active Tokens", value: "Live" },
  { label: "Departments", value: "6" },
  { label: "Uptime", value: "99.9%" },
];

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username, password }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Invalid credentials");
      }

      const role = data.user.role;
      if (role === "ADMIN") {
        router.push("/admin");
      } else if (role === "RECEPTION") {
        router.push("/reception");
      } else {
        const deptCode = data.user.departmentCode ?? "C";
        router.push(`/department/${deptCode}`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed");
    } finally {
      setLoading(false);
    }
  };

  const handleQuickLogin = (user: string) => {
    setUsername(user);
    setPassword("HospitalFlow2026!");
  };

  return (
    <div className="min-h-screen flex">
      {/* ── Left panel ── */}
      <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-teal-900 via-teal-800 to-emerald-900 flex-col justify-between p-12 overflow-hidden">
        {/* Background decoration */}
        <div className="absolute inset-0 overflow-hidden pointer-events-none">
          <div className="absolute -top-32 -left-32 w-96 h-96 bg-teal-600/20 rounded-full blur-3xl" />
          <div className="absolute top-1/2 -right-24 w-72 h-72 bg-emerald-500/15 rounded-full blur-3xl" />
          <div className="absolute -bottom-24 left-1/4 w-80 h-80 bg-teal-500/10 rounded-full blur-3xl" />
          {/* Grid pattern */}
          <div
            className="absolute inset-0 opacity-[0.04]"
            style={{
              backgroundImage:
                "linear-gradient(#fff 1px,transparent 1px),linear-gradient(90deg,#fff 1px,transparent 1px)",
              backgroundSize: "40px 40px",
            }}
          />
        </div>

        {/* Logo */}
        <div className="relative">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex items-center justify-center">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="text-white font-bold text-lg tracking-tight">HospitalFlow</span>
          </div>
        </div>

        {/* Centre content */}
        <div className="relative space-y-8">
          <div>
            <h1 className="text-4xl font-extrabold text-white leading-tight">
              Smart Queue<br />
              <span className="text-emerald-300">Management</span>
            </h1>
            <p className="mt-4 text-teal-200 text-base leading-relaxed max-w-sm">
              Real-time patient flow across every department — from registration to discharge.
            </p>
          </div>

          {/* Feature chips */}
          <div className="space-y-3">
            {[
              { icon: Shield, text: "Role-based secure access" },
              { icon: Activity, text: "Live queue & token tracking" },
              { icon: Stethoscope, text: "Multi-specialty workspace" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                  <Icon className="w-4 h-4 text-emerald-300" />
                </div>
                <span className="text-teal-100 text-sm">{text}</span>
              </div>
            ))}
          </div>

          {/* Stats row */}
          <div className="flex gap-6 pt-2">
            {STATS.map((s) => (
              <div key={s.label}>
                <p className="text-xl font-bold text-white">{s.value}</p>
                <p className="text-xs text-teal-300 mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Footer note */}
        <div className="relative">
          <p className="text-teal-400 text-xs">
            © 2026 HospitalFlow · Secure Clinical Platform
          </p>
        </div>
      </div>

      {/* ── Right panel ── */}
      <div className="flex-1 flex flex-col justify-center bg-[#F4F9F7] px-6 py-12 lg:px-16 xl:px-24">
        {/* Mobile logo */}
        <div className="lg:hidden mb-10 flex flex-col items-center">
          <div className="w-12 h-12 rounded-2xl bg-teal-800 flex items-center justify-center mb-3 shadow-lg">
            <Activity className="w-6 h-6 text-white" />
          </div>
          <p className="text-teal-900 font-bold text-lg">HospitalFlow</p>
        </div>

        <div className="w-full max-w-sm mx-auto">
          {/* Heading */}
          <div className="mb-8">
            <h2 className="text-2xl font-extrabold text-teal-950 tracking-tight">
              Staff Sign-In
            </h2>
            <p className="mt-1.5 text-sm text-teal-700/70">
              Access your designated clinical workspace
            </p>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="mb-5 p-3.5 bg-red-50 border border-red-200 text-red-700 rounded-xl text-sm flex items-start gap-2.5"
            >
              <AlertCircle className="w-4 h-4 mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Form */}
          <form className="space-y-5" onSubmit={handleSubmit}>
            {/* Username */}
            <div>
              <label
                htmlFor="username"
                className="block text-xs font-semibold uppercase tracking-wider text-teal-900 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <User className="w-4 h-4 text-teal-400" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-4 py-3 bg-white border border-teal-200 rounded-xl text-teal-950 text-sm placeholder:text-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent shadow-sm transition"
                  placeholder="Enter your username"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-teal-900 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
                  <Lock className="w-4 h-4 text-teal-400" />
                </div>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-12 py-3 bg-white border border-teal-200 rounded-xl text-teal-950 text-sm placeholder:text-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-500 focus:border-transparent shadow-sm transition"
                  placeholder="••••••••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-teal-400 hover:text-teal-600 text-xs font-medium transition"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 px-4 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-teal-700 to-emerald-700 hover:from-teal-800 hover:to-emerald-800 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-600 disabled:opacity-60 disabled:cursor-not-allowed shadow-md hover:shadow-lg transition-all duration-200"
            >
              {loading ? (
                <>
                  <svg className="animate-spin w-4 h-4" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
                  </svg>
                  Authenticating…
                </>
              ) : (
                <>
                  Sign In to Workspace
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Quick login */}
          <div className="mt-8">
            <div className="relative flex items-center gap-3 mb-4">
              <div className="flex-1 h-px bg-teal-100" />
              <span className="text-xs font-medium text-teal-400 whitespace-nowrap">Quick Demo Access</span>
              <div className="flex-1 h-px bg-teal-100" />
            </div>

            <div className="grid grid-cols-2 gap-2">
              {ROLES.map(({ key, label, icon: Icon, bg }) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleQuickLogin(key)}
                  className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border text-xs font-semibold transition-all duration-150 ${bg}`}
                >
                  <Icon className="w-3.5 h-3.5 flex-shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          <p className="mt-8 text-center text-xs text-teal-400">
            All demo accounts use password{" "}
            <code className="font-mono bg-teal-50 px-1.5 py-0.5 rounded text-teal-600 border border-teal-100">
              HospitalFlow2026!
            </code>
          </p>
        </div>
      </div>
    </div>
  );
}
