"use client";

import { useEffect, useState, use, useRef, useCallback } from "react";
import Link from "next/link";
import {
  PhoneCall,
  Play,
  CheckCircle2,
  UserX,
  RefreshCw,
  ArrowRightLeft,
  AlertTriangle,
  Stethoscope,
  FileText,
  User,
  ShieldAlert,
  RotateCcw,
  Timer,
  AlertCircle,
  Building,
  Users,
} from "lucide-react";

interface Counter {
  id: string;
  label: string;
  status: "OPEN" | "CLOSED";
  doctorName?: string | null;
  specialty?: string | null;
  doctorAvailable: boolean;
  onEmergencyLeave?: boolean;
}

interface Token {
  id: string;
  number: string;
  state: "WAITING" | "CALLED" | "IN_SERVICE" | "COMPLETED" | "NO_SHOW";
  requeueCount: number;
  counterId: string | null;
  calledAt?: string | null;
  startedAt?: string | null;
  counter?: { label: string; doctorName?: string | null } | null;
  assignedDoctorName?: string | null;
  treatmentNotes?: string | null;
  visit?: {
    patientName?: string | null;
    patientPhone?: string | null;
    treatmentReason?: string | null;
    visitNumber: string;
  } | null;
}

interface DepartmentData {
  id: string;
  code: string;
  name: string;
  counters: Counter[];
  tokens: Token[];
  pairedTimetables?: Record<string, any>;
}

/**
 * Strict specialty matcher:
 * Ensures patients are ONLY matched to doctors of their requested specialization.
 */
function matchesDoctorSpecialty(
  treatmentReason?: string | null,
  specialty?: string | null
): boolean {
  if (!specialty) return true;
  const spec = specialty.toLowerCase();
  const reason = (treatmentReason || "").toLowerCase();

  if (spec.includes("cardio")) {
    return reason.includes("cardio") || reason.includes("heart");
  }
  if (spec.includes("ortho")) {
    return reason.includes("ortho") || reason.includes("bone") || reason.includes("joint");
  }
  if (spec.includes("pediatric")) {
    return reason.includes("pediatric") || reason.includes("child");
  }
  if (spec.includes("derma")) {
    return reason.includes("derma") || reason.includes("skin") || reason.includes("allergy");
  }
  if (spec.includes("relief") || spec.includes("emergency")) {
    return true; // Emergency/Relief desk attends any emergency/unassigned waiting token
  }
  if (spec.includes("general")) {
    return reason.includes("general") || reason.includes("physician");
  }
  if (spec.includes("blood count") || spec.includes("cbc")) {
    return reason.includes("cbc") || reason.includes("blood count");
  }
  if (spec.includes("lipid") || spec.includes("cholesterol")) {
    return reason.includes("lipid") || reason.includes("cholesterol");
  }
  if (spec.includes("glucose") || spec.includes("hba1c") || spec.includes("diabetes")) {
    return reason.includes("glucose") || reason.includes("hba1c") || reason.includes("diabetes");
  }
  if (spec.includes("lft") || spec.includes("kft") || spec.includes("liver") || spec.includes("kidney")) {
    return reason.includes("lft") || reason.includes("kft") || reason.includes("liver") || reason.includes("kidney");
  }
  if (spec.includes("thyroid") || spec.includes("tsh")) {
    return reason.includes("thyroid") || reason.includes("tsh");
  }
  if (spec.includes("urine")) {
    return reason.includes("urine");
  }
  return true;
}

export default function DepartmentWorkspacePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const resolvedParams = use(params);
  const deptCode = resolvedParams.code.toUpperCase();

  const [deptData, setDeptData] = useState<DepartmentData | null>(null);
  const [allDepartments, setAllDepartments] = useState<Array<{ id: string; name: string; code: string }>>([]);
  const [selectedCounterId, setSelectedCounterId] = useState<string>("");
  const [targetTransferDeptId, setTargetTransferDeptId] = useState<string>("");
  const [transferTokenId, setTransferTokenId] = useState<string | null>(null);
  const [emergencyModalCounterId, setEmergencyModalCounterId] = useState<string | null>(null);
  const [emergencyReason, setEmergencyReason] = useState("Summoned for emergency clinical procedure");
  const [loading, setLoading] = useState(true);
  const [pendingAction, setPendingAction] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);

  const deptIdRef = useRef<string | null>(null);

  // ── Appointment slot countdown ─────────────────────────────────────────────
  const SLOT_TIMEOUT_SECS = 5 * 60;
  const [countdownSecs, setCountdownSecs] = useState<number | null>(null);
  const countdownRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const startCountdown = useCallback((startedAt: string | null | undefined) => {
    if (countdownRef.current) clearInterval(countdownRef.current);
    if (!startedAt) { setCountdownSecs(null); return; }

    const tick = () => {
      const elapsed = Math.floor((Date.now() - new Date(startedAt).getTime()) / 1000);
      const remaining = SLOT_TIMEOUT_SECS - elapsed;
      setCountdownSecs(remaining > 0 ? remaining : 0);
    };
    tick();
    countdownRef.current = setInterval(tick, 1000);
  }, []);

  // Clean up on unmount
  useEffect(() => () => { if (countdownRef.current) clearInterval(countdownRef.current); }, []);
  // ─────────────────────────────────────────────────────────────────────────────

  // Select counter helper that also syncs with the URL
  const handleSelectCounter = (counterId: string) => {
    setSelectedCounterId(counterId);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("counter", counterId);
      window.history.replaceState({}, "", url.toString());
    }
  };

  // 1. Initial load: Resolve department ID once
  useEffect(() => {
    let isMounted = true;
    async function initDepartments() {
      try {
        const deptsRes = await fetch("/api/departments");
        if (!deptsRes.ok) throw new Error("Failed to load departments");
        const depts = await deptsRes.json();
        if (!isMounted) return;
        setAllDepartments(depts);

        const target = depts.find((d: any) => d.code === deptCode);
        if (!target) throw new Error(`Department code ${deptCode} not found`);
        deptIdRef.current = target.id;

        // Fetch queue immediately
        await loadQueue(target.id);
      } catch (err) {
        if (isMounted) {
          setErrorMessage(err instanceof Error ? err.message : "Error loading workspace");
          setLoading(false);
        }
      }
    }
    initDepartments();

    return () => {
      isMounted = false;
    };
  }, [deptCode]);

  // 2. High-speed queue polling: Only hits specific queue endpoint
  const loadQueue = async (deptId?: string) => {
    const id = deptId || deptIdRef.current;
    if (!id) return;

    try {
      const qRes = await fetch(`/api/departments/${id}/queue`);
      if (!qRes.ok) throw new Error("Failed to load queue");
      const qData = await qRes.json();
      setDeptData(qData);

      // Auto-select counter based on URL parameter or first open counter
      setSelectedCounterId((prev) => {
        if (typeof window !== "undefined") {
          const urlParams = new URLSearchParams(window.location.search);
          const paramCounterId = urlParams.get("counter");
          if (paramCounterId && qData.counters.some((c: Counter) => c.id === paramCounterId)) {
            return paramCounterId;
          }
        }
        if (prev && qData.counters.some((c: Counter) => c.id === prev)) return prev;
        const firstOpen = qData.counters.find((c: Counter) => c.status === "OPEN" && !c.onEmergencyLeave);
        return firstOpen?.id || qData.counters[0]?.id || "";
      });
    } catch (err) {
      console.warn("Queue sync warning:", err);
    } finally {
      setLoading(false);
    }
  };

  // Background polling every 4 seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (document.visibilityState === "visible" && !pendingAction) {
        loadQueue();
      }
    }, 4000);
    return () => clearInterval(interval);
  }, [pendingAction]);

  // CALL NEXT: Instant optimistic update + immediate feedback strictly for selected doctor's specialty
  const handleCallNext = async () => {
    if (!deptData || !selectedCounterId || pendingAction) return;

    const selectedCounter = deptData.counters.find((c) => c.id === selectedCounterId);
    const doctorWaitingTokens = deptData.tokens.filter(
      (t) => t.state === "WAITING" && matchesDoctorSpecialty(t.visit?.treatmentReason, selectedCounter?.specialty)
    );

    if (doctorWaitingTokens.length === 0) {
      setErrorMessage(`No patients currently waiting for ${selectedCounter?.specialty || "this doctor"}.`);
      return;
    }

    setPendingAction("calling");
    setErrorMessage(null);
    setSuccessNotice(null);

    // Optimistic UI: Find token scheduled for this desk from timetable and assign immediately
    const isLead = selectedCounter
      ? selectedCounter.label.toLowerCase().includes("lead") || !selectedCounter.label.toLowerCase().includes("secondary")
      : true;
    const activeTimetable = selectedCounter?.specialty ? deptData.pairedTimetables?.[selectedCounter.specialty] : null;
    const myDoctorSchedule = isLead ? activeTimetable?.leadDoctor : activeTimetable?.secondaryDoctor;
    const myNextSlot = myDoctorSchedule?.timetable?.[0];
    const targetToken = myNextSlot
      ? doctorWaitingTokens.find((t) => t.id === myNextSlot.tokenId) || doctorWaitingTokens[0]
      : doctorWaitingTokens[0];

    if (targetToken) {
      setDeptData((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          tokens: prev.tokens.map((t) =>
            t.id === targetToken.id
              ? { ...t, state: "CALLED", counterId: selectedCounterId }
              : t
          ),
        };
      });
    }

    try {
      const res = await fetch(`/api/departments/${deptData.id}/call-next`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ counterId: selectedCounterId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to call next patient");
      }
      setSuccessNotice(`Called token ${data.token?.number || targetToken?.number || "next patient"}`);
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Error calling next token");
    } finally {
      await loadQueue();
      setPendingAction(null);
    }
  };

  // TOKEN ACTION (Start / Complete / No-Show): Instant optimistic feedback
  const handleTokenAction = async (action: "start" | "complete" | "no-show" | "requeue", tokenId: string) => {
    if (pendingAction) return;

    setPendingAction(action);
    setErrorMessage(null);
    setSuccessNotice(null);

    // Optimistic UI: Update state in 0ms
    setDeptData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tokens: prev.tokens.map((t) => {
          if (t.id !== tokenId) return t;
          if (action === "start") return { ...t, state: "IN_SERVICE", startedAt: new Date().toISOString() };
          if (action === "complete") return { ...t, state: "COMPLETED" };
          if (action === "no-show") return { ...t, state: "NO_SHOW", counterId: null };
          return t;
        }),
      };
    });

    try {
      const res = await fetch(`/api/tokens/${tokenId}/${action}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || `Failed to ${action} token`);
      }

      if (action === "complete") setSuccessNotice("Patient service completed successfully.");
      if (action === "start") setSuccessNotice("Consultation started.");
      if (action === "no-show") setSuccessNotice("Token marked as No-Show.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Action failed");
    } finally {
      await loadQueue();
      setPendingAction(null);
    }
  };

  const handleTransfer = async () => {
    if (!transferTokenId || !targetTransferDeptId || pendingAction) return;

    setPendingAction("transferring");
    setErrorMessage(null);
    setSuccessNotice(null);

    // Optimistic UI: complete token immediately
    setDeptData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        tokens: prev.tokens.filter((t) => t.id !== transferTokenId),
      };
    });

    try {
      const res = await fetch(`/api/tokens/${transferTokenId}/transfer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetDepartmentId: targetTransferDeptId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Transfer failed");
      }
      setTransferTokenId(null);
      setSuccessNotice("Patient transferred to the next department queue.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Transfer error");
    } finally {
      await loadQueue();
      setPendingAction(null);
    }
  };

  const handleEmergencyDeparture = async () => {
    if (!emergencyModalCounterId || pendingAction) return;

    setPendingAction("emergency");
    setErrorMessage(null);
    setSuccessNotice(null);

    try {
      const res = await fetch("/api/emergency/doctor-departure", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          counterId: emergencyModalCounterId,
          reason: emergencyReason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Emergency handoff failed");
      }
      setEmergencyModalCounterId(null);
      setSuccessNotice(data.message || "Emergency registered. Active patients reassigned to relief room.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Emergency processing error");
    } finally {
      await loadQueue();
      setPendingAction(null);
    }
  };

  const handleRestoreDoctor = async (counterId: string) => {
    setPendingAction("restoring");
    try {
      const res = await fetch("/api/emergency/restore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ counterId }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error?.message || "Failed to restore doctor");
      }
      setSuccessNotice("Doctor returned from emergency. Room is now OPEN.");
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : "Restore error");
    } finally {
      await loadQueue();
      setPendingAction(null);
    }
  };

  const handleToggleCounter = async (counterId: string, currentStatus: "OPEN" | "CLOSED") => {
    // Optimistic toggle
    setDeptData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        counters: prev.counters.map((c) =>
          c.id === counterId ? { ...c, status: currentStatus === "OPEN" ? "CLOSED" : "OPEN" } : c
        ),
      };
    });

    try {
      await fetch(`/api/counters/${counterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          status: currentStatus === "OPEN" ? "CLOSED" : "OPEN",
        }),
      });
    } catch (err) {
      console.warn("Toggle counter error:", err);
    } finally {
      await loadQueue();
    }
  };

  // ── Countdown useEffect: must be before early returns (Rules of Hooks) ───────
  const activeTokenForCountdown = deptData?.tokens.find(
    (t) => (t.state === "CALLED" || t.state === "IN_SERVICE") && t.counterId === selectedCounterId
  );
  useEffect(() => {
    if (activeTokenForCountdown?.state === "IN_SERVICE") {
      startCountdown(activeTokenForCountdown.startedAt);
    } else {
      if (countdownRef.current) clearInterval(countdownRef.current);
      setCountdownSecs(null);
    }
  }, [activeTokenForCountdown?.id, activeTokenForCountdown?.state, activeTokenForCountdown?.startedAt, startCountdown]);
  // ─────────────────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F7F5] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-4 border-teal-800 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-semibold text-teal-900">Connecting to {deptCode} workspace...</p>
        </div>
      </div>
    );
  }

  if (!deptData) {
    return (
      <div className="min-h-screen bg-[#F1F7F5] flex items-center justify-center p-6">
        <div className="bg-white p-6 rounded-2xl border border-red-200 text-red-700 max-w-md text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold">{errorMessage || "Unable to load department."}</p>
        </div>
      </div>
    );
  }

  const selectedCounter = deptData.counters.find((c) => c.id === selectedCounterId);

  // STRICT SPECIALTY FILTERING:
  // Only tokens matching the selected doctor's specialty are shown in this dashboard's waiting line!
  const doctorWaitingTokens = deptData.tokens.filter(
    (t) => t.state === "WAITING" && matchesDoctorSpecialty(t.visit?.treatmentReason, selectedCounter?.specialty)
  );

  const selectedTimetable = selectedCounter?.specialty ? deptData.pairedTimetables?.[selectedCounter.specialty] : null;
  const isLeadDesk = selectedCounter
    ? selectedCounter.label.toLowerCase().includes("lead") || !selectedCounter.label.toLowerCase().includes("secondary")
    : true;
  const myDeskScheduledCount = doctorWaitingTokens.length === 0
    ? 0
    : selectedTimetable
    ? (isLeadDesk ? selectedTimetable.leadDoctor?.timetable?.length : selectedTimetable.secondaryDoctor?.timetable?.length) ?? 0
    : doctorWaitingTokens.length;

  const activeToken = deptData.tokens.find(
    (t) => (t.state === "CALLED" || t.state === "IN_SERVICE") && t.counterId === selectedCounterId
  );

  const specialtyDisplay = selectedCounter?.specialty
    ? (selectedCounter.specialty.split("(")[0] || "").split("/")[0]?.trim() || "General"
    : "General";

  return (
    <div className="min-h-screen bg-[#F1F7F5] py-6 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-5">
        {/* Specialist Dashboard Switcher Tabs (For Consultation OPD & Laboratory Diagnostics) */}
        {(deptCode === "C" || deptCode === "L") && (
          <div className="bg-white p-3.5 rounded-2xl border border-teal-200/90 shadow-2xs space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-teal-900 flex items-center gap-1.5">
                <Stethoscope className="w-3.5 h-3.5 text-teal-700" />
                {deptCode === "C" ? "Select Doctor Specialist Dashboard:" : "Select Laboratory Test Bench Dashboard:"}
              </span>
              <span className="text-[10px] font-bold text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-full border border-teal-200">
                100% Isolated {deptCode === "C" ? "Specialty" : "Diagnostic Panel"} Queues
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
              {deptData.counters.map((c) => {
                const isSelected = c.id === selectedCounterId;
                const specTokens = deptData.tokens.filter(
                  (t) => t.state === "WAITING" && matchesDoctorSpecialty(t.visit?.treatmentReason, c.specialty)
                );
                const tt = c.specialty ? deptData.pairedTimetables?.[c.specialty] : null;
                const isCounterLead = c.label.toLowerCase().includes("lead") || !c.label.toLowerCase().includes("secondary");
                const scheduledForDoctor = specTokens.length === 0
                  ? 0
                  : tt
                  ? (isCounterLead ? tt.leadDoctor?.timetable?.length : tt.secondaryDoctor?.timetable?.length) ?? 0
                  : specTokens.length;

                const shortDoctorName = c.doctorName
                  ? (c.doctorName.split(",")[0] || c.doctorName).replace("Dr. ", "Dr. ")
                  : c.label;
                const shortSpec = c.specialty
                  ? (c.specialty.split("(")[0] || "").split("/")[0]?.trim() || "Diagnostics"
                  : "Diagnostics";
                const roleBadge = c.label.includes("(Lead)")
                  ? "Lead"
                  : c.label.includes("(Secondary)")
                  ? deptCode === "L" ? "2nd Tech" : "2nd Doc"
                  : "";

                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCounter(c.id)}
                    className={`p-2.5 rounded-xl text-left border transition relative flex flex-col justify-between ${
                      isSelected
                        ? "bg-teal-800 text-white border-teal-800 shadow-md ring-2 ring-teal-700/60"
                        : "bg-teal-50/40 text-teal-950 border-teal-200/80 hover:bg-teal-100/60 hover:border-teal-300"
                    }`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-1">
                        <span className={`text-[10px] font-mono font-bold ${isSelected ? "text-teal-200" : "text-teal-700"}`}>
                          {(c.label.split("—")[0] || c.label).trim()}
                        </span>
                        {roleBadge && (
                          <span className={`text-[9px] px-1 py-0.2 rounded font-black ${
                            isSelected
                              ? "bg-teal-900 text-teal-200 border border-teal-600"
                              : roleBadge === "Lead"
                              ? "bg-teal-100 text-teal-900 border border-teal-200"
                              : "bg-amber-100 text-amber-900 border border-amber-200"
                          }`}>
                            {roleBadge}
                          </span>
                        )}
                      </div>
                      <span
                        className={`w-2 h-2 rounded-full ${
                          c.onEmergencyLeave
                            ? "bg-amber-400 animate-pulse"
                            : c.status === "OPEN"
                            ? "bg-emerald-400"
                            : "bg-gray-400"
                        }`}
                        title={c.onEmergencyLeave ? "Emergency Leave" : c.status}
                      />
                    </div>
                    <div>
                      <p className="text-xs font-black truncate">{shortDoctorName}</p>
                      <p className={`text-[10px] font-medium truncate ${isSelected ? "text-teal-200" : "text-teal-800/80"}`}>
                        {shortSpec}
                      </p>
                    </div>
                    <div className="mt-2 pt-1 border-t border-white/20 flex items-center justify-between text-[10px]">
                      <span className={isSelected ? "text-teal-200" : "text-teal-900/60"}>Waiting:</span>
                      <span className={`px-1.5 py-0.2 rounded font-black ${
                        isSelected
                          ? "bg-teal-950 text-teal-100"
                          : scheduledForDoctor > 0
                          ? "bg-teal-200 text-teal-950"
                          : "bg-gray-100 text-gray-600"
                      }`}>
                        {scheduledForDoctor}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-teal-200 gap-4">
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-1 bg-teal-800 text-white font-mono font-bold text-xs rounded-md shadow-sm">
                {deptData.code}
              </span>
              <h1 className="text-2xl font-black text-teal-950">
                {selectedCounter?.doctorName
                  ? `${selectedCounter.doctorName} — ${specialtyDisplay} ${deptCode === "L" ? "Bench" : "Workspace"}`
                  : `${deptData.name} Workspace`}
              </h1>
            </div>
            <p className="text-xs text-teal-900/70 mt-1">
              {selectedCounter
                ? `${selectedCounter.label} • ${deptCode === "L" ? "Laboratory Testing for" : "Specialist in"} ${selectedCounter.specialty || (deptCode === "L" ? "Diagnostics" : "OPD")}`
                : "Active patient calling, clinical notes, and emergency handoffs"}
            </p>
          </div>

          {/* Desk Selector */}
          <div className="flex items-center space-x-3">
            <label htmlFor="counterSelect" className="text-xs font-bold uppercase text-teal-900">
              {deptCode === "L" ? "Active Bench:" : "Active Desk:"}
            </label>
            <select
              id="counterSelect"
              value={selectedCounterId}
              onChange={(e) => handleSelectCounter(e.target.value)}
              className="px-3 py-2 border border-teal-200 rounded-xl text-sm bg-white font-semibold text-teal-950 focus:ring-teal-700 shadow-sm"
            >
              {deptData.counters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label} {c.doctorName ? `(${c.doctorName})` : ""} - {c.status} {c.onEmergencyLeave ? "[EMERGENCY]" : ""}
                </option>
              ))}
            </select>
          </div>
        </header>

        {errorMessage && (
          <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex items-center justify-between">
            <div className="flex items-center">
              <AlertTriangle className="w-5 h-5 mr-2 flex-shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button type="button" onClick={() => setErrorMessage(null)} className="font-bold text-red-700 ml-2">&times;</button>
          </div>
        )}

        {successNotice && (
          <div role="status" className="p-4 bg-teal-50 border border-teal-200 rounded-xl text-teal-900 text-sm flex items-center justify-between animate-fade-in">
            <div className="flex items-center">
              <CheckCircle2 className="w-5 h-5 mr-2 flex-shrink-0 text-teal-700" />
              <span className="font-semibold">{successNotice}</span>
            </div>
            <button type="button" onClick={() => setSuccessNotice(null)} className="font-bold text-teal-700 ml-2">&times;</button>
          </div>
        )}

        {/* Action Hero Area */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Active Patient Card */}
          <div className="md:col-span-2 bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-5">
            <div className="flex items-center justify-between border-b border-teal-100 pb-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-teal-900">
                  {deptCode === "L" ? "Current Test Bench Patient" : "Current Desk Patient"}
                </h2>
                {selectedCounter && (
                  <p className="text-xs text-teal-900/70 mt-0.5">
                    {selectedCounter.label} • {selectedCounter.doctorName || (deptCode === "L" ? "Lab Technician" : "Clinician")} ({selectedCounter.specialty || (deptCode === "L" ? "Diagnostics" : "General")})
                  </p>
                )}
              </div>
              {activeToken && (
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-100 text-amber-800">
                  {activeToken.state}
                </span>
              )}
            </div>

            {activeToken ? (
              <div className="space-y-5">
                <div className="text-center py-2">
                  <p className="text-xs text-teal-900/60 font-semibold uppercase">Active Token</p>
                  <h3 className="text-5xl sm:text-6xl font-black text-teal-950 mt-1 tracking-tight">
                    {activeToken.number}
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono mt-1">
                    Visit: {activeToken.visit?.visitNumber || "N/A"}
                  </p>
                </div>

                {/* ── 5-Minute Appointment Slot Timer ──────────────────── */}
                {activeToken.state === "IN_SERVICE" && countdownSecs !== null && (
                  (() => {
                    const mins = Math.floor(countdownSecs / 60);
                    const secs = countdownSecs % 60;
                    const pct = Math.max(0, (countdownSecs / (5 * 60)) * 100);
                    const urgent = countdownSecs <= 60;
                    const expired = countdownSecs === 0;
                    return (
                      <div
                        className={`p-3 rounded-2xl border text-xs space-y-2 ${
                          expired
                            ? "bg-red-50 border-red-400 animate-pulse"
                            : urgent
                            ? "bg-amber-50 border-amber-400"
                            : "bg-teal-50/60 border-teal-200"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className={`flex items-center gap-1.5 font-bold text-[11px] uppercase tracking-wider ${
                            expired ? "text-red-700" : urgent ? "text-amber-800" : "text-teal-800"
                          }`}>
                            <Timer className="w-3.5 h-3.5" />
                            {expired
                              ? "Slot Time Elapsed — Please wrap up"
                              : urgent
                              ? "⚠ Less than 1 minute remaining"
                              : "Appointment Slot Timer"}
                          </span>
                          <span className={`font-black text-base tabular-nums ${
                            expired ? "text-red-700" : urgent ? "text-amber-700" : "text-teal-900"
                          }`}>
                            {expired ? "0:00" : `${mins}:${String(secs).padStart(2, "0")}`}
                          </span>
                        </div>
                        {/* Progress bar — drains left to right */}
                        <div className="h-1.5 w-full bg-teal-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full transition-all duration-1000 ${
                              expired ? "bg-red-500" : urgent ? "bg-amber-500" : "bg-teal-600"
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <p className={`text-[10px] font-medium ${expired ? "text-red-700" : urgent ? "text-amber-700" : "text-teal-700"}`}>
                          {expired
                            ? "5-minute slot has ended. Click «Complete Service» to call the next patient."
                            : "5-minute appointment slot. Click «Complete Service» when done."}
                        </p>
                      </div>
                    );
                  })()
                )}
                {/* ─────────────────────────────────────────────────────────── */}

                {/* Patient Clinical Info Box */}
                <div className="p-4 bg-teal-50/70 rounded-2xl border border-teal-200 text-left space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-teal-950 flex items-center gap-1.5">
                      <User className="w-4 h-4 text-teal-700" />
                      {activeToken.visit?.patientName || "Anonymous Patient"}
                    </span>
                    {activeToken.visit?.patientPhone && (
                      <span className="text-teal-900/70 font-mono">
                        {activeToken.visit.patientPhone}
                      </span>
                    )}
                  </div>
                  <div className="pt-1.5 border-t border-teal-100">
                    <span className="text-teal-900/60 font-semibold uppercase text-[10px]">
                      Reason for Visit / Symptoms:
                    </span>
                    <p className="text-teal-950 font-bold mt-0.5">
                      {activeToken.visit?.treatmentReason || activeToken.treatmentNotes || "General Clinical Consultation"}
                    </p>
                  </div>
                  {activeToken.treatmentNotes && activeToken.treatmentNotes !== activeToken.visit?.treatmentReason && (
                    <div className="pt-1 text-[11px] text-amber-900 bg-amber-50 p-2 rounded-lg border border-amber-200">
                      <strong>Clinical Notes:</strong> {activeToken.treatmentNotes}
                    </div>
                  )}
                </div>

                {/* ACTION BUTTONS WITH INSTANT FEEDBACK */}
                <div className="flex flex-wrap gap-3">
                  {activeToken.state === "CALLED" && (
                    <button
                      type="button"
                      disabled={!!pendingAction}
                      onClick={() => handleTokenAction("start", activeToken.id)}
                      className="flex-1 py-3 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-xl text-sm flex items-center justify-center space-x-2 transition shadow-sm disabled:opacity-60"
                    >
                      {pendingAction === "start" ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-white" />
                          <span>Starting Consultation...</span>
                        </>
                      ) : (
                        <>
                          <Play className="w-4 h-4" />
                          <span>Start Consultation</span>
                        </>
                      )}
                    </button>
                  )}

                  {activeToken.state === "IN_SERVICE" && (
                    <>
                      <button
                        type="button"
                        disabled={!!pendingAction}
                        onClick={() => handleTokenAction("complete", activeToken.id)}
                        className="flex-1 py-3 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-xl text-sm flex items-center justify-center space-x-2 transition shadow-sm disabled:opacity-60"
                      >
                        {pendingAction === "complete" ? (
                          <>
                            <RefreshCw className="w-4 h-4 animate-spin text-white" />
                            <span>Completing Service...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Complete Service</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        disabled={!!pendingAction}
                        onClick={() => setTransferTokenId(activeToken.id)}
                        className="py-3 px-5 border-2 border-teal-700 hover:bg-teal-50 text-teal-950 font-bold rounded-xl text-sm flex items-center justify-center space-x-2 transition disabled:opacity-60"
                      >
                        <ArrowRightLeft className="w-4 h-4 text-teal-800" />
                        <span>Transfer</span>
                      </button>
                    </>
                  )}

                  {activeToken.state === "CALLED" && (
                    <button
                      type="button"
                      disabled={!!pendingAction}
                      onClick={() => handleTokenAction("no-show", activeToken.id)}
                      className="py-3 px-4 border border-amber-300 hover:bg-amber-50 text-amber-900 font-bold rounded-xl text-sm flex items-center justify-center space-x-2 transition disabled:opacity-60"
                    >
                      {pendingAction === "no-show" ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin text-amber-900" />
                          <span>Marking No-Show...</span>
                        </>
                      ) : (
                        <>
                          <UserX className="w-4 h-4" />
                          <span>No-Show</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="text-center py-10 space-y-4">
                <p className="text-sm text-teal-900/60 font-medium">No patient currently at this desk.</p>
                <button
                  type="button"
                  disabled={!!pendingAction || myDeskScheduledCount === 0}
                  onClick={handleCallNext}
                  className="py-3.5 px-8 bg-teal-800 hover:bg-teal-900 text-white font-black rounded-2xl text-base shadow-sm inline-flex items-center space-x-2 disabled:opacity-40 transition active:scale-95"
                >
                  {pendingAction === "calling" ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin text-white" />
                      <span>Calling Next Patient...</span>
                    </>
                  ) : (
                    <>
                      <PhoneCall className="w-5 h-5" />
                      <span>
                        Call Next {specialtyDisplay} Patient ({myDeskScheduledCount} waiting)
                      </span>
                    </>
                  )}
                </button>
              </div>
            )}
          </div>

          {/* Smart Paired Timetable & 3+ Capacity Overflow Schedule */}
          {selectedCounter?.specialty && deptData.pairedTimetables?.[selectedCounter.specialty] && (() => {
            const tt = deptData.pairedTimetables[selectedCounter.specialty];
            const isLeadDesk = selectedCounter.label.toLowerCase().includes("lead") || !selectedCounter.label.toLowerCase().includes("secondary");
            const leadDoc = tt.leadDoctor;
            const secDoc = tt.secondaryDoctor;

            return (
              <div className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-teal-100 pb-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
                      <h2 className="text-sm font-black text-teal-950 uppercase tracking-wide">
                        Paired Doctor Timetable & Capacity Flow
                      </h2>
                    </div>
                    <p className="text-xs text-teal-900/70 mt-0.5">
                      Specialty: <strong className="text-teal-950">{selectedCounter.specialty}</strong> • Auto-Overflow Threshold:{" "}
                      <strong>3 Patients</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {tt.isOverflowActive ? (
                      <span className="px-2.5 py-1 bg-amber-100 text-amber-900 border border-amber-300 rounded-full text-xs font-bold animate-pulse">
                        ⚡ 3+ Overflow Active (Sharing Queue)
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 bg-teal-50 text-teal-800 border border-teal-200 rounded-full text-xs font-semibold">
                        Lead Attending Queue (≤3 Patients)
                      </span>
                    )}
                  </div>
                </div>

                {/* 2-Column Timetable Grid (Lead vs Secondary) */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Lead Doctor Column */}
                  <div className={`p-4 rounded-2xl border ${isLeadDesk ? "bg-teal-50/70 border-teal-300 shadow-2xs" : "bg-[#F9FCFB] border-teal-100"}`}>
                    <div className="flex items-center justify-between border-b border-teal-200/80 pb-2 mb-3">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-teal-800 text-white uppercase tracking-wider">
                          Lead Specialist
                        </span>
                        <h3 className="font-extrabold text-sm text-teal-950 mt-1">{leadDoc?.doctorName || "Lead Doctor"}</h3>
                        <p className="text-[11px] text-teal-800/80 font-medium">{leadDoc?.counterLabel || "Desk"}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${leadDoc?.onEmergencyLeave ? "bg-red-100 text-red-900 border-red-300" : "bg-emerald-100 text-emerald-900 border-emerald-300"}`}>
                          {leadDoc?.onEmergencyLeave ? "EMERGENCY LEAVE" : leadDoc?.status || "OPEN"}
                        </span>
                        <p className="text-xs font-bold text-teal-950 mt-1">{leadDoc?.timetable?.length || 0} scheduled</p>
                      </div>
                    </div>

                    {leadDoc?.timetable && leadDoc.timetable.length > 0 ? (
                      <div className="space-y-2">
                        {leadDoc.timetable.map((slot: any, idx: number) => (
                          <div key={slot.tokenId} className="p-2.5 bg-white rounded-xl border border-teal-100 flex items-center justify-between text-xs shadow-2xs">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-teal-900 bg-teal-50 px-2 py-0.5 rounded border border-teal-200 font-mono">
                                #{slot.tokenNumber}
                              </span>
                              <span className="font-bold text-teal-950">{slot.patientName}</span>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-teal-800">{slot.scheduledTime}</span>
                              <span className="text-[10px] text-teal-600 block">(in ~{slot.estimatedMinutesFromNow}m)</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-xs text-teal-900/50 italic py-2 text-center">No queue slots booked currently</p>
                    )}
                  </div>

                  {/* Secondary Doctor Column */}
                  <div className={`p-4 rounded-2xl border ${!isLeadDesk ? "bg-teal-50/70 border-teal-300 shadow-2xs" : "bg-[#F9FCFB] border-teal-100"}`}>
                    <div className="flex items-center justify-between border-b border-teal-200/80 pb-2 mb-3">
                      <div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-700 text-white uppercase tracking-wider">
                          Secondary Relief Specialist
                        </span>
                        <h3 className="font-extrabold text-sm text-teal-950 mt-1">{secDoc?.doctorName || "Secondary Doctor"}</h3>
                        <p className="text-[11px] text-teal-800/80 font-medium">{secDoc?.counterLabel || "Desk"}</p>
                      </div>
                      <div className="text-right">
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${secDoc?.onEmergencyLeave ? "bg-red-100 text-red-900 border-red-300" : "bg-emerald-100 text-emerald-900 border-emerald-300"}`}>
                          {secDoc?.onEmergencyLeave ? "EMERGENCY LEAVE" : secDoc?.status || "OPEN"}
                        </span>
                        <p className="text-xs font-bold text-teal-950 mt-1">{secDoc?.timetable?.length || 0} scheduled</p>
                      </div>
                    </div>

                    {secDoc?.timetable && secDoc.timetable.length > 0 ? (
                      <div className="space-y-2">
                        {secDoc.timetable.map((slot: any, idx: number) => (
                          <div key={slot.tokenId} className="p-2.5 bg-white rounded-xl border border-teal-100 flex items-center justify-between text-xs shadow-2xs">
                            <div className="flex items-center gap-2">
                              <span className="font-black text-emerald-900 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-mono">
                                #{slot.tokenNumber}
                              </span>
                              <div>
                                <span className="font-bold text-teal-950">{slot.patientName}</span>
                                {slot.isOverflow && (
                                  <span className="ml-1.5 px-1.5 py-0.2 bg-amber-100 text-amber-900 rounded text-[9px] font-bold">
                                    3+ Overflow
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="text-right">
                              <span className="font-bold text-teal-800">{slot.scheduledTime}</span>
                              <span className="text-[10px] text-teal-600 block">(in ~{slot.estimatedMinutesFromNow}m)</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="py-3 text-center text-xs text-teal-900/60">
                        <p className="font-medium">Secondary Doctor on Standby</p>
                        <p className="text-[11px] text-teal-700/70 mt-0.5">
                          Activates automatically when queue crosses 3 patients or on emergency hand-off.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Department Counters & Emergency Panel */}
          <div className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-teal-100 pb-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-teal-900">
                {deptCode === "L" ? "Test Benches & Technicians" : "Counters & Specialists"}
              </h2>
              <span className="text-[10px] text-teal-700 font-bold">
                {deptData.counters.length} {deptCode === "L" ? "Active Benches" : "Active Rooms"}
              </span>
            </div>
            <div className="space-y-3">
              {deptData.counters.map((c) => {
                const isSelected = c.id === selectedCounterId;
                const counterWaiting = deptData.tokens.filter(
                  (t) => t.state === "WAITING" && matchesDoctorSpecialty(t.visit?.treatmentReason, c.specialty)
                );
                return (
                  <div
                    key={c.id}
                    className={`p-3 rounded-2xl border text-xs space-y-2 transition ${
                      isSelected
                        ? "bg-teal-100/60 border-teal-700 ring-1 ring-teal-600"
                        : c.onEmergencyLeave
                        ? "bg-amber-50 border-amber-300"
                        : c.status === "OPEN"
                        ? "bg-teal-50/50 border-teal-200"
                        : "bg-gray-50 border-gray-200"
                    }`}
                  >
                    <div
                      className="cursor-pointer"
                      onClick={() => handleSelectCounter(c.id)}
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="font-bold text-teal-950 text-sm flex items-center gap-1.5">
                            {c.label}
                            {isSelected && (
                              <span className="text-[10px] bg-teal-800 text-white px-1.5 py-0.2 rounded font-bold">
                                Current
                              </span>
                            )}
                          </p>
                          <p className="text-teal-900/80 font-medium">
                            {c.doctorName || "Staff Clinician"}
                          </p>
                          <p className="text-[11px] text-teal-900/60">{c.specialty || "Clinical Practice"}</p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            c.onEmergencyLeave
                              ? "bg-red-100 text-red-800"
                              : c.status === "OPEN"
                              ? "bg-teal-700 text-white"
                              : "bg-gray-200 text-gray-700"
                          }`}
                        >
                          {c.onEmergencyLeave ? "EMERGENCY LEAVE" : c.status}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] text-teal-900/70 font-semibold flex items-center justify-between">
                        <span>{deptCode === "L" ? "Waiting for this bench:" : "Waiting for this doctor:"}</span>
                        <span className="font-bold text-teal-950">{counterWaiting.length} patients</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1.5 border-t border-teal-100/60">
                      {c.onEmergencyLeave ? (
                        <button
                          type="button"
                          disabled={!!pendingAction}
                          onClick={() => handleRestoreDoctor(c.id)}
                          className="flex-1 py-1.5 px-2.5 bg-teal-800 hover:bg-teal-900 text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 shadow-sm transition"
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>{deptCode === "L" ? "Restore Bench" : "Restore Doctor"}</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleCounter(c.id, c.status)}
                            className={`flex-1 py-1.5 px-2 rounded-lg font-semibold text-[11px] transition ${
                              c.status === "OPEN"
                                ? "bg-gray-200 text-gray-800 hover:bg-gray-300"
                                : "bg-teal-700 text-white hover:bg-teal-800"
                            }`}
                          >
                            {c.status === "OPEN"
                              ? deptCode === "L" ? "Close Bench" : "Close Room"
                              : deptCode === "L" ? "Open Bench" : "Open Room"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setEmergencyModalCounterId(c.id)}
                            className="py-1.5 px-2.5 bg-red-100 hover:bg-red-200 text-red-800 rounded-lg font-bold text-[11px] flex items-center gap-1 transition"
                            title={deptCode === "L" ? "Technician emergency / equipment issue" : "Doctor called for hospital emergency"}
                          >
                            <ShieldAlert className="w-3 h-3 text-red-700" />
                            <span>Emergency</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* STRICTLY ISOLATED WAITING QUEUE LIST */}
        <div className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-teal-100 pb-3 mb-4 gap-2">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xs font-bold uppercase tracking-wider text-teal-900">
                  {selectedCounter
                    ? `${selectedCounter.doctorName || selectedCounter.label} — Waiting Queue`
                    : "Specialty Waiting Line"}
                </h2>
                <span className="px-2 py-0.5 bg-teal-800 text-white text-[11px] font-black rounded-full">
                  {myDeskScheduledCount} scheduled for this desk ({doctorWaitingTokens.length} total in specialty)
                </span>
              </div>
              <p className="text-[11px] text-teal-900/60 mt-0.5">
                Strict Specialty Isolation: Showing only patients registered for{" "}
                <strong className="text-teal-950 font-semibold">{selectedCounter?.specialty || "this clinic"}</strong>. Patients for other specialties are isolated to their respective doctors.
              </p>
            </div>
          </div>

          {doctorWaitingTokens.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <CheckCircle2 className="w-8 h-8 text-teal-600/50 mx-auto" />
              <p className="text-sm font-bold text-teal-950">Queue is clear for this specialty</p>
              <p className="text-xs text-teal-900/60 max-w-sm mx-auto">
                No patients are currently waiting for {selectedCounter?.specialty || "this doctor"}. Other specialty queues are managed at their respective specialist desks.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-teal-50">
              {doctorWaitingTokens.map((t, idx) => (
                <div key={t.id} className="py-3 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <span className="w-6 text-xs font-bold text-teal-900/50">{idx + 1}</span>
                    <span className="text-base font-black text-teal-950">{t.number}</span>
                    {t.visit?.patientName && (
                      <span className="text-xs font-bold text-teal-900">
                        {t.visit.patientName}
                      </span>
                    )}
                    {t.visit?.treatmentReason && (
                      <span className="text-xs text-muted-foreground hidden sm:inline">
                        • {t.visit.treatmentReason}
                      </span>
                    )}
                    <span className="px-2 py-0.5 bg-teal-100 text-teal-900 text-[10px] font-bold rounded-full border border-teal-300">
                      {specialtyDisplay} Match
                    </span>
                    {t.requeueCount > 0 && (
                      <span className="px-2 py-0.5 bg-amber-50 text-amber-800 text-[10px] font-bold rounded">
                        Requeued
                      </span>
                    )}
                  </div>
                  <span className="text-xs font-semibold text-teal-800 bg-teal-50 px-2 py-1 rounded-md">
                    Waiting in Turn
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Transfer Modal */}
        {transferTokenId && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-teal-100 space-y-4">
              <h3 className="text-lg font-bold text-teal-950">Transfer Patient to Next Department</h3>
              <p className="text-xs text-teal-900/70">
                This will complete the current consultation and atomically place the patient into the target department line.
              </p>
              <div>
                <label className="block text-xs font-bold uppercase text-teal-900 mb-1">
                  Destination Department
                </label>
                <select
                  value={targetTransferDeptId}
                  onChange={(e) => setTargetTransferDeptId(e.target.value)}
                  className="w-full px-3 py-2 border border-teal-200 rounded-xl text-sm bg-white"
                >
                  <option value="">Select target department...</option>
                  {allDepartments
                    .filter((d) => d.id !== deptData.id)
                    .map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.code})
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  type="button"
                  onClick={() => setTransferTokenId(null)}
                  className="px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!targetTransferDeptId || !!pendingAction}
                  onClick={handleTransfer}
                  className="px-4 py-2 text-sm font-bold bg-teal-800 hover:bg-teal-900 text-white rounded-xl disabled:opacity-50 flex items-center gap-2"
                >
                  {pendingAction === "transferring" ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Transferring...</span>
                    </>
                  ) : (
                    <span>Confirm Transfer</span>
                  )}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Emergency Departure Modal */}
        {emergencyModalCounterId && (() => {
          const emergencyDepartingCounter = deptData.counters.find((c) => c.id === emergencyModalCounterId);
          const emergencyBackupDoctor = deptData.counters.find(
            (c) =>
              c.id !== emergencyModalCounterId &&
              c.specialty === emergencyDepartingCounter?.specialty &&
              !c.onEmergencyLeave
          );

          return (
            <div className="fixed inset-0 bg-black/40 backdrop-blur-sm flex items-center justify-center p-4 z-50">
              <div className="bg-white rounded-3xl p-6 max-w-md w-full shadow-xl border border-red-200 space-y-4">
                <div className="flex items-center gap-2 text-red-700">
                  <ShieldAlert className="w-5 h-5 flex-shrink-0" />
                  <h3 className="text-lg font-bold text-teal-950">
                    {deptCode === "L" ? "Lab Bench Emergency Hand-Off" : "Specialist Emergency Departure"}
                  </h3>
                </div>

                <div className="p-3.5 bg-red-50/80 rounded-2xl border border-red-200 text-xs space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-red-900">
                      {deptCode === "L" ? "Departing Technician / Bench:" : "Departing Doctor:"}
                    </span>
                    <span className="font-bold text-red-950">{emergencyDepartingCounter?.doctorName || emergencyDepartingCounter?.label}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-teal-900">
                      {deptCode === "L" ? "Diagnostic Test Panel:" : "Specialization:"}
                    </span>
                    <span className="font-bold text-teal-950">{emergencyDepartingCounter?.specialty || (deptCode === "L" ? "Diagnostics" : "OPD")}</span>
                  </div>
                  <div className="flex items-center justify-between pt-1 border-t border-red-200/60">
                    <span className="font-semibold text-teal-900">
                      {deptCode === "L" ? "Designated 2nd Technician / Bench:" : "Designated 2nd Specialist:"}
                    </span>
                    <span className="font-bold text-teal-950">
                      {emergencyBackupDoctor
                        ? `${emergencyBackupDoctor.doctorName} (${(emergencyBackupDoctor.label.split("—")[0] || emergencyBackupDoctor.label).trim()})`
                        : deptCode === "L" ? "On-call Lab Technician" : "On-call Specialist"}
                    </span>
                  </div>
                  <p className="text-[11px] text-teal-900/80 pt-1 border-t border-red-200/60 leading-relaxed">
                    Patients for <strong>{emergencyDepartingCounter?.specialty}</strong> will be seamlessly transferred to <strong>{emergencyBackupDoctor?.doctorName || (deptCode === "L" ? "the secondary technician" : "the second specialist")}</strong> without loss of queue position.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-teal-900 mb-1">
                    Emergency Justification / Reason
                  </label>
                  <input
                    type="text"
                    value={emergencyReason}
                    onChange={(e) => setEmergencyReason(e.target.value)}
                    placeholder={deptCode === "L" ? "e.g. Specimen analyzer calibration or equipment emergency" : "e.g. Called to emergency OT for urgent surgery"}
                    className="w-full px-3 py-2 border border-teal-200 rounded-xl text-sm bg-white"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setEmergencyModalCounterId(null)}
                    className="px-4 py-2 text-sm font-semibold text-teal-900 hover:bg-teal-50 rounded-xl"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    disabled={!!pendingAction}
                    onClick={handleEmergencyDeparture}
                    className="px-4 py-2 text-sm font-bold bg-red-700 hover:bg-red-800 text-white rounded-xl disabled:opacity-50 flex items-center gap-2"
                  >
                    {pendingAction === "emergency" ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Transferring...</span>
                      </>
                    ) : (
                      <span>
                        {emergencyBackupDoctor
                          ? `Transfer to ${emergencyBackupDoctor.doctorName?.split(",")[0] || (deptCode === "L" ? "2nd Tech" : "2nd Doctor")}`
                          : "Execute Emergency Hand-Off"}
                      </span>
                    )}
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
