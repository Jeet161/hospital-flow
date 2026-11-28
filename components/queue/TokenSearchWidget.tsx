"use client";

import { useState, useEffect } from "react";
import { Search, ArrowRight, Clock, Users, Stethoscope, AlertCircle, RefreshCw, User, FileText, CheckCircle2, Sparkles } from "lucide-react";
import Link from "next/link";

export default function TokenSearchWidget() {
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenResult, setTokenResult] = useState<any | null>(null);
  const [activeUserToken, setActiveUserToken] = useState<{
    tokenNumber: string;
    visitNumber: string;
    rawLinkToken?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("hospitalflow_active_visit");
      if (saved) {
        setActiveUserToken(JSON.parse(saved));
      }
    } catch {}
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setError(null);
    setLoading(true);
    setTokenResult(null);

    try {
      const res = await fetch(`/api/track/live?q=${encodeURIComponent(query.trim())}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Token or visit not found. Please verify your search.");
      }
      setTokenResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error finding token");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-teal-700/20 shadow-sm space-y-5">
      <div className="text-center sm:text-left">
        <span className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
          <Search className="w-4 h-4 text-teal-700" />
          Live Token & Queue Status Finder
        </span>
        <h3 className="text-xl sm:text-2xl font-black text-teal-950 mt-1">
          Check Your Real-Time Queue Status
        </h3>
        <p className="text-xs text-teal-900/70 mt-1">
          Enter your exact Token Number (e.g. <strong className="font-mono text-teal-950">C-001</strong>), Visit ID (e.g. <strong className="font-mono text-teal-950">V-000006</strong>), registered Phone Number, or Patient Name.
        </p>
      </div>

      <form onSubmit={handleSearch} className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
            <Search className="w-4 h-4 text-teal-700" />
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by token (C-001), visit (V-000006), or phone..."
            className="w-full pl-10 pr-3 py-3 border border-teal-200 rounded-xl text-teal-950 text-sm font-semibold focus:ring-teal-700 focus:border-teal-700"
          />
        </div>
        <button
          type="submit"
          disabled={loading || !query.trim()}
          className="py-3 px-6 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-xl text-sm transition shadow-sm disabled:opacity-50 flex items-center justify-center space-x-2 flex-shrink-0"
        >
          {loading ? (
            <RefreshCw className="w-4 h-4 animate-spin" />
          ) : (
            <>
              <span>Find Token</span>
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>

      {/* Active Device Token Quick Action */}
      {activeUserToken && (
        <div className="p-3.5 bg-teal-50 border border-teal-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex items-center space-x-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
            <span className="text-xs font-bold text-teal-950 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-teal-700" />
              Your Active Booking: <strong className="font-mono text-teal-900 bg-white px-2 py-0.5 rounded border border-teal-200">{activeUserToken.tokenNumber}</strong>
              <span className="text-teal-700 font-normal">({activeUserToken.visitNumber})</span>
            </span>
          </div>

          <Link
            href={`/track/${activeUserToken.rawLinkToken || activeUserToken.tokenNumber}`}
            className="px-3.5 py-1.5 bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs rounded-xl shadow-xs transition flex items-center justify-center gap-1.5 shrink-0"
          >
            <span>Open Live Tracker</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {error && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-xs font-medium flex items-center">
          <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 text-red-600" />
          <span>{error}</span>
        </div>
      )}

      {/* Live Result Card */}
      {tokenResult && tokenResult.currentToken && (
        <div className="p-6 bg-teal-50/70 rounded-2xl border-2 border-teal-600 text-center space-y-4">
          <div className="flex items-center justify-between border-b border-teal-100 pb-3 text-left">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block">
                {tokenResult.currentToken.departmentName}
              </span>
              <span className="text-xs text-muted-foreground font-mono">
                Visit: {tokenResult.visit?.visitNumber}
              </span>
            </div>
            <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-800 text-white">
              {tokenResult.currentToken.state}
            </span>
          </div>

          <div>
            <h4 className="text-5xl font-black text-teal-950">
              {tokenResult.currentToken.number}
            </h4>
            {tokenResult.currentToken.counterLabel && (
              <p className="text-xs font-bold text-teal-800 mt-1">
                At {tokenResult.currentToken.counterLabel}
              </p>
            )}
          </div>

          {/* Patient and Clinical Details */}
          <div className="p-3 bg-white rounded-xl border border-teal-100 text-left text-xs space-y-1">
            {tokenResult.visit?.patientName && (
              <p className="text-teal-950 font-bold flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-teal-700" />
                <span>Patient: {tokenResult.visit.patientName}</span>
              </p>
            )}
            <p className="text-teal-900/80 font-medium flex items-center gap-1.5">
              <FileText className="w-3.5 h-3.5 text-teal-700" />
              <span>Purpose: {tokenResult.visit?.treatmentReason || "General Clinical Consultation"}</span>
            </p>
            <p className="text-teal-900 font-bold flex items-center gap-1.5">
              <Stethoscope className="w-3.5 h-3.5 text-teal-700" />
              <span>Doctor: {tokenResult.currentToken.assignedDoctorName} ({tokenResult.currentToken.doctorSpecialty})</span>
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 text-left">
            <div className="p-3 bg-white rounded-xl border border-teal-100">
              <span className="text-[10px] font-semibold text-teal-800 flex items-center gap-1">
                <Clock className="w-3 h-3" /> Est. Wait Time
              </span>
              <p className="text-xl font-black text-teal-950 mt-0.5">
                ~{tokenResult.estimate?.minutes ?? 0} <span className="text-xs font-normal">min</span>
              </p>
            </div>
            <div className="p-3 bg-white rounded-xl border border-teal-100">
              <span className="text-[10px] font-semibold text-teal-800 flex items-center gap-1">
                <Users className="w-3 h-3" /> Patients Ahead
              </span>
              <p className="text-xl font-black text-teal-950 mt-0.5">
                {tokenResult.currentToken.patientsAhead}
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-teal-100">
            <span className="text-xs text-teal-900/60 font-medium">
              Real-time synchronization active
            </span>
            <div className="flex items-center space-x-3 w-full sm:w-auto">
              <Link
                href={`/track/${tokenResult.currentToken.number}`}
                className="w-full sm:w-auto px-4 py-2 bg-teal-800 hover:bg-teal-900 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-1.5"
              >
                <span>Open Live Tracker</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
