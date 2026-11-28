"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import {
  Clock,
  Activity,
  CheckCircle2,
  UserX,
  RefreshCw,
  Search,
  Filter,
  User,
  Stethoscope,
  Building,
  ArrowRight,
  Flame,
  Sparkles,
} from "lucide-react";

interface PatientToken {
  id: string;
  number: string;
  state: "WAITING" | "CALLED" | "IN_SERVICE" | "COMPLETED" | "NO_SHOW";
  departmentName: string;
  departmentCode: string;
  patientName: string;
  patientPhone: string | null;
  treatmentReason: string;
  visitNumber: string;
  counterLabel: string | null;
  doctorName: string | null;
  doctorSpecialty: string | null;
  waitMinutes: number | null;
  position: number | null;
  createdAt: string;
  calledAt: string | null;
  completedAt: string | null;
}

interface QueueOverviewResponse {
  summary: {
    waiting: number;
    inProcess: number;
    completed: number;
    leftOut: number;
    total: number;
  };
  tokens: PatientToken[];
  timestamp: string;
}

export default function LiveQueueDashboard() {
  const [data, setData] = useState<QueueOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState<"ALL" | "WAITING" | "IN_PROCESS" | "COMPLETED" | "LEFT_OUT">("ALL");
  const [departmentFilter, setDepartmentFilter] = useState<string>("ALL");
  const [searchQuery, setSearchQuery] = useState("");
  const [lastSyncSecondsAgo, setLastSyncSecondsAgo] = useState(0);
  const [userActiveVisit, setUserActiveVisit] = useState<{
    tokenNumber: string;
    visitNumber: string;
    rawLinkToken?: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("hospitalflow_active_visit");
      if (saved) {
        setUserActiveVisit(JSON.parse(saved));
      }
    } catch {}
  }, []);

  const fetchOverview = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const res = await fetch("/api/queue/overview");
      if (!res.ok) throw new Error("Failed to load queue overview");
      const json: QueueOverviewResponse = await res.json();
      setData(json);
      setLastSyncSecondsAgo(0);
    } catch (err) {
      console.warn("Queue overview fetch error:", err);
    } finally {
      setLoading(false);
      if (isManual) setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchOverview();
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchOverview();
      }
    }, 4000);

    const secondTimer = setInterval(() => {
      setLastSyncSecondsAgo((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(secondTimer);
    };
  }, []);

  if (loading && !data) {
    return (
      <div className="bg-white rounded-3xl p-8 border border-[#D1E5DE] shadow-sm text-center space-y-3">
        <div className="w-8 h-8 border-4 border-teal-800 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm font-semibold text-teal-900">Loading live patient queue dashboard...</p>
      </div>
    );
  }

  const summary = data?.summary || { waiting: 0, inProcess: 0, completed: 0, leftOut: 0, total: 0 };
  const allTokens = data?.tokens || [];

  // Filter logic
  const filteredTokens = allTokens.filter((t) => {
    // 1. Status Filter
    if (selectedFilter === "WAITING" && t.state !== "WAITING") return false;
    if (selectedFilter === "IN_PROCESS" && t.state !== "CALLED" && t.state !== "IN_SERVICE") return false;
    if (selectedFilter === "COMPLETED" && t.state !== "COMPLETED") return false;
    if (selectedFilter === "LEFT_OUT" && t.state !== "NO_SHOW") return false;

    // 2. Department Filter
    if (departmentFilter !== "ALL" && t.departmentCode !== departmentFilter) return false;

    // 3. Search query
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      const matchNum = t.number.toLowerCase().includes(q);
      const matchName = t.patientName.toLowerCase().includes(q);
      const matchReason = t.treatmentReason.toLowerCase().includes(q);
      const matchVisit = t.visitNumber.toLowerCase().includes(q);
      const matchDoc = (t.doctorName || "").toLowerCase().includes(q);
      if (!matchNum && !matchName && !matchReason && !matchVisit && !matchDoc) return false;
    }

    return true;
  });

  return (
    <section className="bg-white rounded-3xl p-6 sm:p-8 border border-[#D1E5DE] shadow-sm space-y-6">
      {/* Header and Live indicator */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between pb-4 border-b border-teal-100 gap-3">
        <div>
          <div className="flex items-center space-x-2">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
            <h2 className="text-xl sm:text-2xl font-black text-teal-950">
              Live Hospital Patient Flow Dashboard
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-teal-900/70 mt-1">
            Real-time tracking of patients waiting, currently in consultation, completed, and left out
          </p>
        </div>

        <div className="flex items-center space-x-3 shrink-0">
          <span className="text-[11px] font-mono text-teal-900/60 hidden sm:inline">
            Updated {lastSyncSecondsAgo}s ago
          </span>
          <button
            type="button"
            onClick={() => fetchOverview(true)}
            disabled={refreshing}
            className="px-3 py-1.5 bg-teal-50 hover:bg-teal-100 text-teal-900 text-xs font-bold rounded-xl border border-teal-200 transition flex items-center space-x-1.5 shadow-2xs"
            title="Refresh patient queue"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin text-teal-800" : "text-teal-700"}`} />
            <span>{refreshing ? "Refreshing..." : "Sync Live"}</span>
          </button>
        </div>
      </div>

      {/* ACTIVE USER TOKEN BANNER (If user on this browser has booked a token) */}
      {userActiveVisit && (
        <div className="bg-gradient-to-r from-teal-900 via-teal-800 to-emerald-900 text-white rounded-2xl p-4 sm:p-5 shadow-sm border border-teal-700/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center space-x-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/10 backdrop-blur border border-white/20 flex flex-col items-center justify-center font-mono font-black shrink-0">
              <span className="text-[10px] text-teal-300 -mb-0.5">ACTIVE</span>
              <span className="text-base text-white">{userActiveVisit.tokenNumber}</span>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-teal-300 flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5 text-teal-300" />
                  Your Active Queue Booking
                </span>
                <span className="text-[11px] font-mono text-teal-200/80">
                  ({userActiveVisit.visitNumber})
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-white/90 mt-0.5">
                Real-time tracking is active for your hospital visit. Monitor your live wait time and position.
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0">
            <Link
              href={`/track/${userActiveVisit.rawLinkToken || userActiveVisit.tokenNumber}`}
              className="px-4 py-2.5 bg-emerald-400 hover:bg-emerald-300 text-teal-950 font-black text-xs rounded-xl shadow-sm transition flex items-center gap-1.5"
            >
              <span>Open Live Tracker</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      )}

      {/* 4 DYNAMIC SUMMARY KPI CARDS */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Waiting Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter("WAITING")}
          className={`p-4 rounded-2xl border text-left transition relative flex flex-col justify-between ${
            selectedFilter === "WAITING"
              ? "bg-amber-500/10 border-amber-500 ring-2 ring-amber-500/30 shadow-sm"
              : "bg-amber-50/50 border-amber-200 hover:bg-amber-100/60"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-amber-900">
              Waiting in Line
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-100 flex items-center justify-center text-amber-800">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl sm:text-4xl font-black text-amber-950">
              {summary.waiting}
            </span>
            <span className="text-[11px] font-semibold text-amber-800/80 block mt-0.5">
              Patients waiting in turn
            </span>
          </div>
        </button>

        {/* In Process Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter("IN_PROCESS")}
          className={`p-4 rounded-2xl border text-left transition relative flex flex-col justify-between ${
            selectedFilter === "IN_PROCESS"
              ? "bg-emerald-500/10 border-emerald-500 ring-2 ring-emerald-500/30 shadow-sm"
              : "bg-emerald-50/50 border-emerald-200 hover:bg-emerald-100/60"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-900">
              In Process
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-100 flex items-center justify-center text-emerald-800">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl sm:text-4xl font-black text-emerald-950">
              {summary.inProcess}
            </span>
            <span className="text-[11px] font-semibold text-emerald-800/80 block mt-0.5">
              In consultation / called
            </span>
          </div>
        </button>

        {/* Completed Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter("COMPLETED")}
          className={`p-4 rounded-2xl border text-left transition relative flex flex-col justify-between ${
            selectedFilter === "COMPLETED"
              ? "bg-teal-500/10 border-teal-700 ring-2 ring-teal-700/30 shadow-sm"
              : "bg-teal-50/50 border-teal-200 hover:bg-teal-100/60"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-teal-900">
              Completed Today
            </span>
            <div className="w-7 h-7 rounded-lg bg-teal-100 flex items-center justify-center text-teal-800">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl sm:text-4xl font-black text-teal-950">
              {summary.completed}
            </span>
            <span className="text-[11px] font-semibold text-teal-800/80 block mt-0.5">
              Service completed
            </span>
          </div>
        </button>

        {/* Left Out / No-Show Card */}
        <button
          type="button"
          onClick={() => setSelectedFilter("LEFT_OUT")}
          className={`p-4 rounded-2xl border text-left transition relative flex flex-col justify-between ${
            selectedFilter === "LEFT_OUT"
              ? "bg-rose-500/10 border-rose-500 ring-2 ring-rose-500/30 shadow-sm"
              : "bg-rose-50/50 border-rose-200 hover:bg-rose-100/60"
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-900">
              Left Out / Missed
            </span>
            <div className="w-7 h-7 rounded-lg bg-rose-100 flex items-center justify-center text-rose-800">
              <UserX className="w-4 h-4" />
            </div>
          </div>
          <div className="mt-3">
            <span className="text-3xl sm:text-4xl font-black text-rose-950">
              {summary.leftOut}
            </span>
            <span className="text-[11px] font-semibold text-rose-800/80 block mt-0.5">
              Missed calls / no-show
            </span>
          </div>
        </button>
      </div>

      {/* FILTER BUTTONS & SEARCH BAR */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        {/* Status Pills */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            type="button"
            onClick={() => setSelectedFilter("ALL")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedFilter === "ALL"
                ? "bg-teal-800 text-white shadow-2xs"
                : "bg-teal-50 text-teal-900 hover:bg-teal-100"
            }`}
          >
            All Patients ({summary.total})
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter("WAITING")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedFilter === "WAITING"
                ? "bg-amber-600 text-white shadow-2xs"
                : "bg-amber-50 text-amber-900 hover:bg-amber-100"
            }`}
          >
            Waiting ({summary.waiting})
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter("IN_PROCESS")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedFilter === "IN_PROCESS"
                ? "bg-emerald-600 text-white shadow-2xs"
                : "bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
            }`}
          >
            In Process ({summary.inProcess})
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter("COMPLETED")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedFilter === "COMPLETED"
                ? "bg-teal-800 text-white shadow-2xs"
                : "bg-teal-50 text-teal-900 hover:bg-teal-100"
            }`}
          >
            Completed ({summary.completed})
          </button>
          <button
            type="button"
            onClick={() => setSelectedFilter("LEFT_OUT")}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedFilter === "LEFT_OUT"
                ? "bg-rose-600 text-white shadow-2xs"
                : "bg-rose-50 text-rose-900 hover:bg-rose-100"
            }`}
          >
            Left Out ({summary.leftOut})
          </button>
        </div>

        {/* Department selector & Search input */}
        <div className="flex items-center space-x-2">
          <select
            value={departmentFilter}
            onChange={(e) => setDepartmentFilter(e.target.value)}
            className="px-2.5 py-1.5 text-xs font-bold text-teal-950 bg-white border border-teal-200 rounded-xl focus:ring-teal-700 shadow-2xs"
          >
            <option value="ALL">All Departments</option>
            <option value="C">Doctor OPD (C)</option>
            <option value="L">Laboratory (L)</option>
            <option value="R">Registration (R)</option>
            <option value="P">Pharmacy (P)</option>
            <option value="K">Checkout (K)</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-teal-700 absolute left-2.5 top-2.5 pointer-events-none" />
            <input
              type="text"
              placeholder="Search token, patient..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-8 pr-3 py-1.5 text-xs border border-teal-200 rounded-xl bg-white text-teal-950 placeholder:text-teal-900/40 focus:ring-teal-700 shadow-2xs w-36 sm:w-44"
            />
          </div>
        </div>
      </div>

      {/* DYNAMIC PATIENT LIST */}
      <div className="border border-teal-100 rounded-2xl overflow-hidden divide-y divide-teal-50">
        {filteredTokens.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <CheckCircle2 className="w-8 h-8 text-teal-600/40 mx-auto" />
            <p className="text-sm font-bold text-teal-950">No patients matching current filter</p>
            <p className="text-xs text-teal-900/60 max-w-sm mx-auto">
              There are currently no patients in this state. Select another category or book a new token.
            </p>
          </div>
        ) : (
          filteredTokens.map((t) => {
            const isWaiting = t.state === "WAITING";
            const isInService = t.state === "IN_SERVICE";
            const isCalled = t.state === "CALLED";
            const isCompleted = t.state === "COMPLETED";
            const isLeftOut = t.state === "NO_SHOW";
            const isThisUser =
              userActiveVisit &&
              (userActiveVisit.tokenNumber === t.number || userActiveVisit.visitNumber === t.visitNumber);

            return (
              <div
                key={t.id}
                className={`p-3.5 sm:p-4 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  isThisUser
                    ? "bg-teal-50/90 border-2 border-teal-600 rounded-xl my-1 shadow-xs"
                    : "bg-white hover:bg-teal-50/40"
                }`}
              >
                {/* Left: Token info & Patient Details */}
                <div className="flex items-start sm:items-center space-x-3">
                  <div className={`w-12 h-12 rounded-2xl flex flex-col items-center justify-center font-mono font-black shrink-0 shadow-2xs ${
                    isThisUser ? "bg-teal-900 text-white ring-2 ring-teal-500" : "bg-teal-800 text-white"
                  }`}>
                    <span className="text-[10px] text-teal-200 -mb-0.5">{t.departmentCode}</span>
                    <span className="text-sm">{t.number}</span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center space-x-2">
                      <span className="text-sm font-black text-teal-950">{t.patientName}</span>
                      <span className="text-[10px] font-mono text-teal-900/60">({t.visitNumber})</span>
                      {isThisUser && (
                        <span className="px-2 py-0.5 bg-teal-800 text-teal-100 text-[10px] font-black rounded-full uppercase tracking-wider">
                          You
                        </span>
                      )}
                    </div>

                    <p className="text-xs text-teal-900/80 font-medium">
                      <strong>{t.departmentName}</strong> • {t.treatmentReason}
                    </p>

                    {(t.doctorName || t.counterLabel) && (
                      <p className="text-[11px] text-teal-700 font-semibold flex items-center gap-1">
                        <Stethoscope className="w-3 h-3 text-teal-600" />
                        <span>
                          {t.counterLabel} {t.doctorName ? `• ${t.doctorName}` : ""}
                        </span>
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: Dynamic Status Badge & Action */}
                <div className="flex items-center justify-between sm:justify-end space-x-3 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-teal-50">
                  {/* Status Badge */}
                  {isWaiting && (
                    <span className="px-2.5 py-1 bg-amber-100 text-amber-900 text-xs font-bold rounded-xl border border-amber-300 flex items-center gap-1">
                      <Clock className="w-3 h-3 text-amber-700" />
                      <span>Waiting {t.position ? `(#${t.position} in line)` : ""}</span>
                    </span>
                  )}

                  {isCalled && (
                    <span className="px-2.5 py-1 bg-blue-100 text-blue-900 text-xs font-black rounded-xl border border-blue-300 animate-pulse flex items-center gap-1">
                      <Activity className="w-3 h-3 text-blue-700" />
                      <span>Called to Desk</span>
                    </span>
                  )}

                  {isInService && (
                    <span className="px-2.5 py-1 bg-emerald-100 text-emerald-900 text-xs font-black rounded-xl border border-emerald-300 flex items-center gap-1">
                      <Activity className="w-3 h-3 text-emerald-700" />
                      <span>In Consultation</span>
                    </span>
                  )}

                  {isCompleted && (
                    <span className="px-2.5 py-1 bg-teal-100 text-teal-900 text-xs font-bold rounded-xl border border-teal-300 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-teal-700" />
                      <span>Completed</span>
                    </span>
                  )}

                  {isLeftOut && (
                    <span className="px-2.5 py-1 bg-rose-100 text-rose-900 text-xs font-bold rounded-xl border border-rose-300 flex items-center gap-1">
                      <UserX className="w-3 h-3 text-rose-700" />
                      <span>Left Out / Missed</span>
                    </span>
                  )}

                  {/* Open Live Tracker Button */}
                  <Link
                    href={`/track/${t.number}`}
                    className={`px-3 py-1.5 font-bold text-xs rounded-xl transition flex items-center gap-1 shrink-0 ${
                      isThisUser
                        ? "bg-teal-800 hover:bg-teal-900 text-white shadow-2xs"
                        : "bg-teal-50 hover:bg-teal-100 text-teal-900 border border-teal-200"
                    }`}
                    title="Open live queue tracking for this token"
                  >
                    <span>Open Live Tracker</span>
                    <ArrowRight className="w-3 h-3 text-teal-600" />
                  </Link>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
