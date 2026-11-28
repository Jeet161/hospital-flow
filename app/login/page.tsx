"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Lock, User, AlertCircle, ArrowRight } from "lucide-react";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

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

      // Route by role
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
    <div className="min-h-screen bg-[#F1F7F5] flex flex-col justify-center py-12 px-6">
      <div className="sm:mx-auto sm:w-full sm:max-w-md">
        <div className="w-12 h-12 rounded-xl bg-teal-800 text-white flex items-center justify-center font-bold text-2xl mx-auto mb-4 shadow-sm">
          HF
        </div>
        <h2 className="text-center text-2xl sm:text-3xl font-extrabold text-teal-950">
          Staff Authentication
        </h2>
        <p className="mt-2 text-center text-sm text-teal-900/70">
          Sign in to access your designated clinical workspace
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md">
        <div className="bg-white py-8 px-6 shadow-sm rounded-2xl border border-[#D1E5DE] sm:px-10">
          <form className="space-y-6" onSubmit={handleSubmit}>
            {error && (
              <div
                role="alert"
                className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-sm flex items-center"
              >
                <AlertCircle className="w-4 h-4 mr-2 flex-shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="username"
                className="block text-xs font-semibold uppercase tracking-wider text-teal-900"
              >
                Username
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-foreground">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="username"
                  name="username"
                  type="text"
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-teal-200 rounded-lg text-teal-950 focus:ring-teal-700 focus:border-teal-700 sm:text-sm"
                  placeholder="admin, reception, doctor_consult, lab_tech…"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-semibold uppercase tracking-wider text-teal-900"
              >
                Password
              </label>
              <div className="mt-1 relative rounded-md shadow-sm">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-muted-foreground">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="block w-full pl-10 pr-3 py-2 border border-teal-200 rounded-lg text-teal-950 focus:ring-teal-700 focus:border-teal-700 sm:text-sm"
                  placeholder="••••••••••••"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex justify-center py-2.5 px-4 border border-transparent rounded-lg shadow-sm text-sm font-semibold text-white bg-teal-800 hover:bg-teal-900 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-teal-700 disabled:opacity-50 transition"
            >
              {loading ? "Authenticating..." : "Sign In to Workspace"}
            </button>
          </form>

          {/* Demo account helper pills */}
          <div className="mt-6 pt-6 border-t border-teal-100">
            <p className="text-xs font-medium text-teal-900/60 mb-2">Quick Demo Accounts:</p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleQuickLogin("admin")}
                className="px-2.5 py-1 text-xs bg-teal-50 text-teal-800 rounded-md border border-teal-200 hover:bg-teal-100"
              >
                Admin
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("reception")}
                className="px-2.5 py-1 text-xs bg-teal-50 text-teal-800 rounded-md border border-teal-200 hover:bg-teal-100"
              >
                Reception
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("doctor_consult")}
                className="px-2.5 py-1 text-xs bg-teal-50 text-teal-800 rounded-md border border-teal-200 hover:bg-teal-100"
              >
                Doctor (Consultation)
              </button>
              <button
                type="button"
                onClick={() => handleQuickLogin("lab_tech")}
                className="px-2.5 py-1 text-xs bg-teal-50 text-teal-800 rounded-md border border-teal-200 hover:bg-teal-100"
              >
                Lab Tech
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
