"use client";

import { useEffect, useState, use } from "react";
import Link from "next/link";
import {
  Clock,
  Users,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
  ChevronRight,
  WifiOff,
  Stethoscope,
  FileText,
  AlertTriangle,
  Building,
} from "lucide-react";

interface TrackerData {
  visit: {
    id: string;
    visitNumber: string;
    status: string;
    treatmentReason?: string;
    expiresAt: string;
  };
  currentToken: {
    id: string;
    number: string;
    state: "WAITING" | "CALLED" | "IN_SERVICE" | "COMPLETED" | "NO_SHOW";
    departmentName: string;
    departmentCode: string;
    counterLabel: string | null;
    assignedDoctorName?: string;
    doctorSpecialty?: string;
    counterOnEmergencyLeave?: boolean;
    treatmentNotes?: string | null;
    patientsAhead: number;
    estimatedTurnTime?: string | null;
    estimatedTurnMinutes?: number | null;
    isAssignedSecondaryOverflow?: boolean;
  };
  pairedTimetable?: {
    specialty: string;
    isOverflowActive: boolean;
    overflowThreshold: number;
    leadDoctor?: { doctorName: string; counterLabel: string };
    secondaryDoctor?: { doctorName: string; counterLabel: string };
  };
  estimate: {
    minutes: number | null;
    status: "OK" | "LOW_CONFIDENCE" | "UNAVAILABLE";
    computedAt: string;
    stale: boolean;
  };
  queueBoard?: {
    serving: Array<{
      tokenId: string;
      number: string;
      counterLabel: string;
      state: string;
    }>;
    waiting: Array<{
      tokenId: string;
      number: string;
      position: number;
      isCurrentPatient: boolean;
    }>;
    completed: Array<{
      tokenId: string;
      number: string;
      counterLabel?: string | null;
      completedAt: string | null;
    }>;
  };
  timeline: Array<{
    tokenId: string;
    departmentCode: string;
    departmentName: string;
    tokenNumber: string;
    state: string;
    counter: string | null;
    doctorName?: string | null;
    treatmentNotes?: string | null;
  }>;
}

export default function PatientTrackerPage({
  params,
}: {
  params: Promise<{ linkId: string }>;
}) {
  const resolvedParams = use(params);
  const linkId = resolvedParams.linkId;

  const [data, setData] = useState<TrackerData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);

  const fetchTrackerData = async () => {
    try {
      const res = await fetch(`/api/track/${linkId}`);
      if (!res.ok) {
        if (res.status === 410) {
          throw new Error("This tracker link has expired.");
        }
        throw new Error("Unable to retrieve queue status.");
      }
      const json: TrackerData = await res.json();
      setData(json);
      setError(null);
      setSecondsAgo(0);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error loading queue status");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrackerData();

    // 5-second polling interval
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchTrackerData();
      }
    }, 5000);

    // Live counter for "updated X seconds ago"
    const timer = setInterval(() => {
      setSecondsAgo((prev) => prev + 1);
    }, 1000);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      clearInterval(interval);
      clearInterval(timer);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [linkId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F7F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-teal-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-teal-900">Loading your live queue status...</p>
        </div>
      </div>
    );
  }

  if (error || !data || !data.visit || !data.currentToken) {
    return (
      <div className="min-h-screen bg-[#F1F7F5] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-sm border border-[#D1E5DE] p-8 text-center">
          <AlertCircle className="w-12 h-12 text-amber-700 mx-auto mb-4" />
          <h2 className="text-xl font-bold text-teal-950 mb-2">Notice</h2>
          <p className="text-sm text-teal-900/80 mb-6">{error || "Queue link or visit data not found."}</p>
          <Link
            href="/about-estimates"
            className="text-xs font-medium text-teal-800 hover:underline"
          >
            Learn about HospitalFlow wait times
          </Link>
        </div>
      </div>
    );
  }

  const { currentToken, estimate, timeline, visit } = data;

  return (
    <div className="min-h-screen bg-[#F1F7F5] flex flex-col justify-between">
      {/* Offline Banner */}
      {isOffline && (
        <div className="bg-amber-600 text-white text-xs font-semibold py-2 px-4 flex items-center justify-center">
          <WifiOff className="w-4 h-4 mr-2" />
          Offline. Reconnecting to live queue...
        </div>
      )}

      {/* Main Patient Card Container */}
      <main className="max-w-md mx-auto w-full p-4 sm:p-6 space-y-5">
        {/* Header */}
        <header className="flex items-center justify-between">
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-teal-800">
              HospitalFlow Patient Tracker
            </span>
            <p className="text-xs text-muted-foreground font-mono">Visit: {visit?.visitNumber ?? "N/A"}</p>
          </div>
          <div className="flex items-center space-x-1 text-xs text-teal-900/70">
            <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "6s" }} />
            <span>Updated {secondsAgo}s ago</span>
          </div>
        </header>

        {/* Emergency Reassignment Banner */}
        {currentToken?.counterOnEmergencyLeave && (
          <div className="p-4 bg-amber-50 border-2 border-amber-500 rounded-2xl shadow-sm text-left space-y-1.5 animate-pulse">
            <div className="flex items-center text-amber-900 font-extrabold text-xs uppercase tracking-wider">
              <AlertTriangle className="w-4 h-4 mr-1.5 text-amber-700 flex-shrink-0" />
              <span>Specialist Emergency Hand-Off</span>
            </div>
            <p className="text-xs text-amber-950 leading-relaxed font-medium">
              Your primary clinician has been summoned for an urgent emergency procedure. You have been seamlessly transitioned to an on-call relief room with no loss of queue priority.
            </p>
          </div>
        )}

        {/* Hero Token Card */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#D1E5DE] text-center space-y-4">
          <div className="flex items-center justify-center gap-2">
            <span className="inline-block px-3 py-1 bg-teal-50 text-teal-900 text-xs font-bold rounded-full border border-teal-200">
              {currentToken.departmentName}
            </span>
            {currentToken.counterLabel && (
              <span className="inline-block px-2.5 py-1 bg-teal-100 text-teal-900 text-xs font-semibold rounded-full">
                {currentToken.counterLabel}
              </span>
            )}
          </div>

          {/* Giant Token Display */}
          <div className="py-1">
            <h1 className="text-6xl sm:text-7xl font-black text-teal-950 tracking-tight">
              {currentToken.number}
            </h1>
          </div>

          {/* Doctor & Specialty Info */}
          <div className="p-3 bg-teal-50/60 rounded-xl border border-teal-100 text-left flex items-start space-x-2.5">
            <Stethoscope className="w-4 h-4 text-teal-800 mt-0.5 flex-shrink-0" />
            <div className="text-xs">
              <p className="font-bold text-teal-950">
                {currentToken.assignedDoctorName || "Attending Clinical Specialist"}
              </p>
              <p className="text-teal-900/70 text-[11px]">
                {currentToken.doctorSpecialty || "General Medicine"}
              </p>
            </div>
          </div>

          {/* Status Message */}
          <div className="pt-1">
            {currentToken.state === "CALLED" && (
              <div
                role="status"
                aria-live="polite"
                className="p-4 bg-amber-50 border-2 border-amber-500 rounded-2xl animate-pulse"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-amber-800">
                  You Have Been Called!
                </p>
                <p className="text-xl font-extrabold text-amber-950 mt-1">
                  Please proceed to {currentToken.counterLabel || "Counter"}
                </p>
              </div>
            )}

            {currentToken.state === "IN_SERVICE" && (
              <div
                role="status"
                aria-live="polite"
                className="p-4 bg-teal-50 border border-teal-300 rounded-2xl"
              >
                <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
                  Currently Being Served
                </p>
                <p className="text-base font-bold text-teal-950 mt-1">
                  At {currentToken.counterLabel || "Department Counter"}
                </p>
              </div>
            )}

            {currentToken.state === "WAITING" && (
              <div className="space-y-3 pt-1">
                {/* Expected Turn Time Highlight Box */}
                {currentToken.estimatedTurnTime && (
                  <div className="p-4 bg-emerald-50/80 border border-emerald-200/80 rounded-2xl text-left flex items-center justify-between">
                    <div>
                      <div className="flex items-center text-xs font-bold text-emerald-800 uppercase tracking-wider gap-1.5 mb-0.5">
                        <Clock className="w-3.5 h-3.5 text-emerald-700" />
                        <span>Estimated Call Time</span>
                        {currentToken.isAssignedSecondaryOverflow && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-900 border border-amber-300 rounded text-[9px] font-extrabold normal-case">
                            ⚡ Fast-Track Overflow Room
                          </span>
                        )}
                      </div>
                      <p className="text-xl font-extrabold text-emerald-950">
                        Around {currentToken.estimatedTurnTime}
                      </p>
                      <p className="text-[11px] text-emerald-800/80 font-medium mt-0.5">
                        {currentToken.patientsAhead === 0
                          ? `You are next in line! Attended by ${currentToken.assignedDoctorName}.`
                          : `${currentToken.patientsAhead} patient${currentToken.patientsAhead > 1 ? "s" : ""} ahead with ${currentToken.assignedDoctorName}`}
                      </p>
                    </div>
                    <div className="px-3 py-1.5 bg-emerald-100 text-emerald-900 rounded-xl text-xs font-bold whitespace-nowrap shadow-xs">
                      in ~{currentToken.estimatedTurnMinutes}m
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-3">
                  {/* Wait time box */}
                  <div className="p-4 bg-[#F1F7F5] rounded-2xl text-left border border-teal-100">
                    <div className="flex items-center text-xs text-teal-800 font-semibold mb-1">
                      <Clock className="w-3.5 h-3.5 mr-1" />
                      <span>Est. Wait Time</span>
                    </div>
                    <div className="text-2xl font-black text-teal-950">
                      {estimate.status === "UNAVAILABLE" ? (
                        <span className="text-base font-bold text-muted-foreground">Unavailable</span>
                      ) : (
                        <>
                          ~{(currentToken.estimatedTurnMinutes && currentToken.estimatedTurnMinutes > 0)
                            ? currentToken.estimatedTurnMinutes
                            : (estimate.minutes && estimate.minutes > 0)
                            ? estimate.minutes
                            : Math.max(5, (currentToken.patientsAhead + 1) * 12)}{" "}
                          <span className="text-xs font-normal text-muted-foreground">min</span>
                        </>
                      )}
                    </div>
                    <p className="text-[10px] text-teal-900/60 mt-1 font-medium">Dynamic Calculation</p>
                  </div>

                  {/* Ahead in queue box */}
                  <div className="p-4 bg-[#F1F7F5] rounded-2xl text-left border border-teal-100">
                    <div className="flex items-center text-xs text-teal-800 font-semibold mb-1">
                      <Users className="w-3.5 h-3.5 mr-1" />
                      <span>Patients Ahead</span>
                    </div>
                    <div className="text-2xl font-black text-teal-950">
                      {currentToken.patientsAhead}
                    </div>
                    <p className="text-[10px] text-teal-900/60 mt-1 font-medium">For this specialist</p>
                  </div>
                </div>
              </div>
            )}

            {currentToken.state === "COMPLETED" && (
              <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-900">
                <CheckCircle2 className="w-8 h-8 text-teal-700 mx-auto mb-1" />
                <p className="font-bold">Service Completed</p>
                <p className="text-xs text-teal-800/80">Thank you for visiting HospitalFlow.</p>
              </div>
            )}
          </div>
        </div>

        {/* Live Department Queue Board */}
        <div className="bg-white rounded-3xl p-5 sm:p-6 shadow-sm border border-[#D1E5DE] space-y-4">
          <div className="flex items-center justify-between border-b border-teal-100 pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block">
                Live Department Queue Board
              </span>
              <h2 className="text-sm font-black text-teal-950 flex items-center gap-1.5 mt-0.5">
                <Users className="w-4 h-4 text-teal-700" />
                <span>{currentToken.departmentName} ({currentToken.departmentCode})</span>
              </h2>
            </div>
            <div className="text-right">
              <span className="text-[10px] text-muted-foreground uppercase tracking-wider block font-medium">Dashboard ID</span>
              <span className="font-mono text-xs font-black text-teal-900 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-md inline-block mt-0.5">
                {visit?.visitNumber}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Currently Serving / Called */}
            <div className="p-3 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Serving Now
              </span>
              {data.queueBoard?.serving && data.queueBoard.serving.length > 0 ? (
                <div className="space-y-1.5">
                  {data.queueBoard.serving.map((s) => (
                    <div key={s.tokenId} className="flex items-center justify-between bg-white p-2 rounded-xl border border-amber-100 shadow-2xs">
                      <span className="font-black text-sm text-amber-950">{s.number}</span>
                      <span className="text-[10px] font-bold text-amber-800 bg-amber-100/80 px-1.5 py-0.5 rounded">
                        {s.counterLabel}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-amber-900/60 font-medium py-2 text-center">No token called yet</p>
              )}
            </div>

            {/* Who is Next (Waiting Line) */}
            <div className="p-3 bg-teal-50/70 border border-teal-200/80 rounded-2xl space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-teal-600" />
                Next in Line
              </span>
              {data.queueBoard?.waiting && data.queueBoard.waiting.length > 0 ? (
                <div className="space-y-1.5">
                  {data.queueBoard.waiting.map((w) => (
                    <div
                      key={w.tokenId}
                      className={`flex items-center justify-between p-2 rounded-xl border text-xs ${
                        w.isCurrentPatient
                          ? "bg-teal-800 text-white font-black border-teal-900 shadow-sm"
                          : "bg-white text-teal-950 font-bold border-teal-100"
                      }`}
                    >
                      <span className="flex items-center gap-1.5">
                        <span className={`text-[10px] w-4 ${w.isCurrentPatient ? "text-teal-200" : "text-teal-600"}`}>
                          #{w.position}
                        </span>
                        <span>{w.number}</span>
                      </span>
                      {w.isCurrentPatient && (
                        <span className="text-[9px] bg-amber-400 text-teal-950 font-black px-1.5 py-0.2 rounded-full uppercase">
                          You
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-teal-900/60 font-medium py-2 text-center">Queue line clear</p>
              )}
            </div>

            {/* Recently Completed */}
            <div className="p-3 bg-gray-50 border border-gray-200 rounded-2xl space-y-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3 text-teal-700" />
                Completed
              </span>
              {data.queueBoard?.completed && data.queueBoard.completed.length > 0 ? (
                <div className="space-y-1.5">
                  {data.queueBoard.completed.map((c) => (
                    <div key={c.tokenId} className="flex items-center justify-between bg-white p-2 rounded-xl border border-gray-100 text-xs">
                      <span className="font-bold text-gray-800">{c.number}</span>
                      <span className="text-[10px] text-teal-700 font-semibold">
                        Done ✓
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-gray-500 font-medium py-2 text-center">No completions yet</p>
              )}
            </div>
          </div>
        </div>

        {/* Treatment Purpose Card */}
        {visit.treatmentReason && (
          <div className="bg-white rounded-2xl p-4 shadow-sm border border-[#D1E5DE] text-left">
            <div className="flex items-center text-teal-900 font-bold text-xs uppercase tracking-wider mb-1">
              <FileText className="w-3.5 h-3.5 mr-1.5 text-teal-700" />
              <span>Treatment Purpose</span>
            </div>
            <p className="text-xs text-teal-950 font-medium">
              {visit.treatmentReason}
            </p>
          </div>
        )}

        {/* Visit Journey Timeline */}
        <div className="bg-white rounded-3xl p-6 shadow-sm border border-[#D1E5DE]">
          <h2 className="text-xs font-bold uppercase tracking-wider text-teal-900 mb-4">
            Visit Progress Timeline
          </h2>
          <div className="space-y-4">
            {timeline.map((step, idx) => {
              const isCurrent = step.tokenId === currentToken.id;
              const isDone = step.state === "COMPLETED";

              return (
                <div key={step.tokenId} className="flex items-start space-x-3">
                  <div className="flex flex-col items-center">
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                        isDone
                          ? "bg-teal-700 text-white"
                          : isCurrent
                          ? "bg-amber-600 text-white ring-4 ring-amber-100"
                          : "bg-teal-100 text-teal-800"
                      }`}
                    >
                      {idx + 1}
                    </div>
                    {idx < timeline.length - 1 && (
                      <div className="w-0.5 h-8 bg-teal-100 my-1" />
                    )}
                  </div>
                  <div className="flex-1 pt-0.5">
                    <div className="flex items-center justify-between">
                      <p
                        className={`text-sm font-bold ${
                          isCurrent ? "text-teal-950" : "text-teal-900/70"
                        }`}
                      >
                        {step.departmentName}
                      </p>
                      <span className="text-xs font-mono font-semibold text-teal-800">
                        {step.tokenNumber}
                      </span>
                    </div>
                    <p className="text-xs text-muted-foreground capitalize">
                      {isCurrent ? currentToken.state.toLowerCase().replace("_", " ") : step.state.toLowerCase()}
                      {step.doctorName && ` • ${step.doctorName}`}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Explainer Link */}
        <div className="text-center pt-1">
          <Link
            href="/about-estimates"
            className="text-xs text-teal-800 hover:underline font-medium inline-flex items-center"
          >
            How does HospitalFlow calculate these wait times?
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </Link>
        </div>
      </main>

      <footer className="text-center py-4 text-[11px] text-teal-900/50">
        HospitalFlow Patient Flow System
      </footer>
    </div>
  );
}
