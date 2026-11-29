"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  ArrowRight,
  User,
  Phone,
  Building,
  Printer,
  Copy,
  Check,
  AlertCircle,
  FileText,
  Stethoscope,
  HeartPulse,
  RefreshCw,
  AlertTriangle,
  Trash2,
  ExternalLink,
  PlusCircle,
  Hourglass,
  ChevronDown,
} from "lucide-react";

interface ActiveTokenData {
  visit: {
    id: string;
    visitNumber: string;
    status: string;
    treatmentReason?: string;
    expiresAt?: string;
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
    patientsAhead: number;
    estimatedTurnTime?: string | null;
    estimatedTurnMinutes?: number | null;
  };
  estimate: {
    minutes: number | null;
    status: string;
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
  rawLinkToken: string;
}

const DOCTOR_SPECIALTIES = [
  { id: "general", label: "General Medicine / Physician", desc: "Common fever, cough, flu & routine checkup" },
  { id: "cardiology", label: "Cardiology (Heart & Chest)", desc: "Chest discomfort, blood pressure & ECG" },
  { id: "orthopedics", label: "Orthopedics (Bones & Joints)", desc: "Joint pain, fractures, spine & arthritis" },
  { id: "pediatrics", label: "Pediatrics (Child Healthcare)", desc: "Infant, child illness & vaccinations" },
  { id: "dermatology", label: "Dermatology (Skin & Allergy)", desc: "Skin rashes, acne, hair & allergies" },
];

const LAB_TESTS = [
  { id: "cbc", label: "Complete Blood Count (CBC)", desc: "Hemoglobin, platelets, WBC & infection screen" },
  { id: "lipid", label: "Lipid Profile & Cholesterol Panel", desc: "Total cholesterol, HDL, LDL & triglycerides" },
  { id: "diabetes", label: "Blood Glucose / HbA1c (Diabetes)", desc: "Fasting blood sugar & 3-month sugar average" },
  { id: "lft_kft", label: "Liver & Kidney Function (LFT / KFT)", desc: "Bilirubin, creatinine, SGOT/SGPT & urea" },
  { id: "thyroid", label: "Thyroid Profile (T3, T4, TSH)", desc: "Thyroid gland hormones & metabolism" },
  { id: "urine", label: "Urine Routine & Microscopy", desc: "UTI, kidney stone screening & protein check" },
];

export default function PatientBookingPage() {
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [treatmentReason, setTreatmentReason] = useState("");
  const [targetDepartmentCode, setTargetDepartmentCode] = useState("C");
  const [doctorSpecialty, setDoctorSpecialty] = useState("General Medicine / Physician");
  const [labTestType, setLabTestType] = useState("Complete Blood Count (CBC)");
  const [customNotes, setCustomNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [canForceNew, setCanForceNew] = useState(false);
  const [expiredNotice, setExpiredNotice] = useState<string | null>(null);
  const [bookingSuccessNotice, setBookingSuccessNotice] = useState<{
    tokenNumber: string;
    visitNumber: string;
    patientName: string;
    departmentName: string;
    treatmentReason: string;
    rawLinkToken: string;
  } | null>(null);
  const [activeToken, setActiveToken] = useState<ActiveTokenData | null>(null);
  const [qrCodeDataUrl, setQrCodeDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [secondsAgo, setSecondsAgo] = useState(0);
  const [specialtyMenuOpen, setSpecialtyMenuOpen] = useState(false);
  const [labMenuOpen, setLabMenuOpen] = useState(false);

  // Check for existing active token in localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem("hospitalflow_active_visit");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (parsed.rawLinkToken) {
          fetchLiveTokenStatus(parsed.rawLinkToken);
        }
      } catch (e) {
        localStorage.removeItem("hospitalflow_active_visit");
      }
    }
  }, []);

  // Poll active token every 4 seconds if one exists
  useEffect(() => {
    if (!activeToken?.rawLinkToken) return;

    const interval = setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchLiveTokenStatus(activeToken.rawLinkToken);
      }
    }, 4000);

    const timer = setInterval(() => {
      setSecondsAgo((prev) => prev + 1);
    }, 1000);

    return () => {
      clearInterval(interval);
      clearInterval(timer);
    };
  }, [activeToken?.rawLinkToken]);

  const fetchLiveTokenStatus = async (rawLinkToken: string) => {
    try {
      const res = await fetch(`/api/track/${rawLinkToken}`);

      // If token/visit has expired (410 Gone or 404 Not Found)
      if (res.status === 410 || res.status === 404) {
        localStorage.removeItem("hospitalflow_active_visit");
        setActiveToken(null);
        setExpiredNotice("Your previous booking has expired. You can now book your next queue token below.");
        return;
      }

      if (!res.ok) return;

      const data = await res.json();
      if (data && data.visit && data.currentToken) {
        // Check if expiry time has passed
        if (data.visit.expiresAt && new Date(data.visit.expiresAt).getTime() < Date.now()) {
          localStorage.removeItem("hospitalflow_active_visit");
          setActiveToken(null);
          setExpiredNotice("Your previous queue booking has expired. You can now book your next appointment.");
          return;
        }

        // If completed or closed, patient has finished their visit and can book next
        if (
          data.currentToken.state === "COMPLETED" ||
          data.currentToken.state === "NO_SHOW" ||
          data.visit.status === "CLOSED"
        ) {
          localStorage.removeItem("hospitalflow_active_visit");
        }

        setActiveToken({
          ...data,
          rawLinkToken,
        });
        setSecondsAgo(0);

        // Generate QR code for phone access
        const trackerUrl = `${window.location.origin}/track/${rawLinkToken}`;
        const qr = await QRCode.toDataURL(trackerUrl, { width: 180, margin: 1 });
        setQrCodeDataUrl(qr);
      }
    } catch (e) {
      console.warn("Failed to poll active token:", e);
    }
  };

  const handleBooking = async (forceNew = false) => {
    setError(null);
    setCanForceNew(false);
    setLoading(true);

    const calculatedReason =
      targetDepartmentCode === "C"
        ? customNotes.trim()
          ? `${doctorSpecialty} — ${customNotes.trim()}`
          : doctorSpecialty
        : customNotes.trim()
          ? `${labTestType} — ${customNotes.trim()}`
          : labTestType;

    try {
      const res = await fetch("/api/patient/book", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          patientName,
          patientPhone,
          treatmentReason: calculatedReason,
          targetDepartmentCode,
          forceNew,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 409) {
          setCanForceNew(true);
        }
        throw new Error(data.error?.message || "Booking failed");
      }

      // Store in localStorage: 1 active token per patient device
      const stored = {
        rawLinkToken: data.tracker.rawLinkToken,
        visitId: data.visit.id,
        visitNumber: data.visit.visitNumber,
        tokenNumber: data.token.number,
        patientPhone,
      };
      localStorage.setItem("hospitalflow_active_visit", JSON.stringify(stored));
      setExpiredNotice(null);
      setError(null);
      setCanForceNew(false);

      // Trigger high-visibility booking success notification
      setBookingSuccessNotice({
        tokenNumber: data.token.number,
        visitNumber: data.visit.visitNumber,
        patientName: patientName || "Patient",
        departmentName: data.token.departmentName || (targetDepartmentCode === "C" ? "Consultation & OPD" : "Diagnostic Laboratory"),
        treatmentReason: calculatedReason,
        rawLinkToken: data.tracker.rawLinkToken,
      });

      // Immediately fetch live token status to update dashboard card
      await fetchLiveTokenStatus(data.tracker.rawLinkToken);

      // Smoothly scroll to top so the confirmation notification is immediately visible
      if (typeof window !== "undefined") {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error creating your appointment");
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleBooking(false);
  };

  const handleCompleteAndBookNext = async () => {
    if (!activeToken?.visit?.id) return;
    setCancelling(true);
    try {
      await fetch("/api/patient/cancel", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ visitId: activeToken.visit.id }),
      });
      localStorage.removeItem("hospitalflow_active_visit");
      setActiveToken(null);
      setError(null);
      setExpiredNotice("Previous visit concluded. You may now book your next department or appointment!");
    } catch (e) {
      alert("Failed to close visit. Please try again.");
    } finally {
      setCancelling(false);
    }
  };

  const handleCopy = () => {
    if (activeToken) {
      const url = `${window.location.origin}/track/${activeToken.rawLinkToken}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const hasActiveToken =
    activeToken &&
    activeToken.currentToken &&
    ["WAITING", "CALLED", "IN_SERVICE"].includes(activeToken.currentToken.state);

  const isCompletedToken =
    activeToken &&
    activeToken.currentToken &&
    (activeToken.currentToken.state === "COMPLETED" || activeToken.currentToken.state === "NO_SHOW");

  return (
    <div className="min-h-screen bg-[#F1F7F5] py-10 px-4 sm:px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        {/* Navigation back */}
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="text-xs font-bold text-teal-800 hover:underline flex items-center"
          >
            &larr; Back to Hospital Overview
          </Link>
          <span className="text-xs font-semibold text-teal-900/60 bg-white px-2.5 py-1 rounded-full border border-teal-200">
            Auto-Expiring Smart Tokens
          </span>
        </div>

        {/* BOOKING SUCCESS NOTIFICATION BANNER */}
        {bookingSuccessNotice && (
          <div className="bg-emerald-50 border-2 border-emerald-500 rounded-3xl p-6 shadow-md text-center space-y-4 animate-fade-in relative">
            <button
              type="button"
              onClick={() => setBookingSuccessNotice(null)}
              className="absolute top-4 right-4 text-emerald-800 hover:text-emerald-950 font-black text-xl p-1"
              title="Dismiss notification"
            >
              &times;
            </button>
            <div className="w-14 h-14 bg-emerald-600 text-white rounded-full flex items-center justify-center mx-auto shadow-sm">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <div>
              <span className="px-3 py-1 bg-emerald-200 text-emerald-950 font-black text-[11px] rounded-full uppercase tracking-wider inline-block">
                ✓ Booking Confirmed & Token Generated
              </span>
              <h2 className="text-4xl sm:text-5xl font-black text-emerald-950 mt-2">
                {bookingSuccessNotice.tokenNumber}
              </h2>
              <p className="text-sm font-bold text-emerald-900 mt-1">
                {bookingSuccessNotice.departmentName}
              </p>
              <p className="text-xs text-emerald-800/90 mt-0.5">
                {bookingSuccessNotice.treatmentReason}
              </p>
              <div className="mt-2 pt-2 border-t border-emerald-200/70 inline-flex items-center gap-2 text-xs text-emerald-950">
                <span>Patient: <strong>{bookingSuccessNotice.patientName}</strong></span>
                <span>•</span>
                <span>Visit ID: <strong className="font-mono">{bookingSuccessNotice.visitNumber}</strong></span>
              </div>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleCopy}
                className="w-full sm:w-auto px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl shadow-sm transition flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Link Copied!" : "Copy Tracker Link"}</span>
              </button>
              <Link
                href={`/track/${bookingSuccessNotice.rawLinkToken}`}
                target="_blank"
                className="w-full sm:w-auto px-4 py-2.5 border-2 border-emerald-700 text-emerald-950 hover:bg-emerald-100 font-bold text-xs rounded-xl transition flex items-center justify-center gap-1.5"
              >
                <span>Open Live Tracker</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        )}

        {/* Notice if previous booking expired */}
        {expiredNotice && (
          <div className="p-4 bg-teal-50 border border-teal-200 rounded-2xl text-teal-900 text-xs font-medium flex items-center justify-between">
            <div className="flex items-center space-x-2">
              <CheckCircle2 className="w-5 h-5 text-teal-700 flex-shrink-0" />
              <span>{expiredNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setExpiredNotice(null)}
              className="text-teal-700 hover:text-teal-900 font-bold ml-2"
            >
              &times;
            </button>
          </div>
        )}

        {/* IF PATIENT HAS FINISHED SERVICE: SHOW COMPLETION BANNER WITH BOOK NEXT BUTTON */}
        {isCompletedToken && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-teal-600 shadow-md text-center space-y-4">
            <div className="w-12 h-12 bg-teal-100 text-teal-800 rounded-full flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-7 h-7 text-teal-700" />
            </div>
            <div>
              <h2 className="text-xl font-black text-teal-950">Visit Concluded (Token {activeToken?.currentToken?.number})</h2>
              <p className="text-xs text-teal-900/70 mt-1">
                Your consultation at {activeToken?.currentToken?.departmentName} has ended. Your queue spot has concluded.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveToken(null);
                setExpiredNotice("You can now generate your next appointment token below.");
              }}
              className="py-3 px-6 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-xl text-sm inline-flex items-center space-x-2 shadow-sm transition"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Book Your Next Department / Token</span>
            </button>
          </div>
        )}

        {/* IF PATIENT HAS AN ACTIVE TOKEN: SHOW LIVE DASHBOARD CARD */}
        {hasActiveToken && (
          <div className="bg-white rounded-3xl p-6 sm:p-8 border-2 border-teal-600 shadow-md space-y-6 text-center">
            {/* Header / Active Badge */}
            <div className="flex items-center justify-between border-b border-teal-100 pb-4">
              <div className="flex items-center space-x-2 text-left">
                <div className="w-8 h-8 rounded-full bg-teal-100 text-teal-800 flex items-center justify-center font-bold">
                  <CheckCircle2 className="w-5 h-5 text-teal-700" />
                </div>
                <div>
                  <span className="text-xs font-extrabold uppercase tracking-wider text-teal-800 block">
                    Active Queue Token
                  </span>
                  <span className="text-[11px] text-muted-foreground font-mono">
                    Visit ID: {activeToken.visit.visitNumber}
                  </span>
                </div>
              </div>

              <div className="flex items-center space-x-1.5 text-xs text-teal-900/70">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" style={{ animationDuration: "4s" }} />
                <span>Updated {secondsAgo}s ago</span>
              </div>
            </div>

            {/* Policy & Expiry Banner */}
            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-amber-900 text-xs font-medium flex items-center justify-between text-left">
              <div className="flex items-center space-x-2">
                <Hourglass className="w-4 h-4 text-amber-700 flex-shrink-0" />
                <span>
                  <strong>Active Session:</strong> Token <strong>{activeToken.currentToken.number}</strong> is active. Once completed or expired, you can book your next token.
                </span>
              </div>
            </div>

            {/* Emergency Hand-Off Banner */}
            {activeToken.currentToken.counterOnEmergencyLeave && (
              <div className="p-3 bg-red-50 border border-red-300 rounded-xl text-left text-xs text-red-900 space-y-1">
                <span className="font-bold flex items-center gap-1 text-red-800">
                  <AlertCircle className="w-4 h-4" /> Doctor Emergency In Progress
                </span>
                <p>Your primary clinician was summoned to an emergency. You are reassigned to an on-call relief room with no queue loss.</p>
              </div>
            )}

            {/* Giant Token Display */}
            <div>
              <span className="inline-block px-3 py-1 bg-teal-50 text-teal-900 text-xs font-bold rounded-full border border-teal-200 mb-2">
                {activeToken.currentToken.departmentName}
              </span>
              <h2 className="text-6xl sm:text-7xl font-black text-teal-950 tracking-tight">
                {activeToken.currentToken.number}
              </h2>
              {activeToken.currentToken.counterLabel && (
                <p className="text-sm font-bold text-teal-800 mt-1">
                  Assigned: {activeToken.currentToken.counterLabel}
                </p>
              )}
            </div>

            {/* Attending Doctor Box */}
            <div className="p-3.5 bg-teal-50/70 rounded-2xl border border-teal-200 text-left flex items-start space-x-3">
              <Stethoscope className="w-4 h-4 text-teal-700 mt-0.5 flex-shrink-0" />
              <div className="text-xs">
                <p className="font-bold text-teal-950">
                  {activeToken.currentToken.assignedDoctorName || "Attending Clinical Specialist"}
                </p>
                <p className="text-teal-900/70 text-[11px]">
                  {activeToken.currentToken.doctorSpecialty || "General Medicine"}
                </p>
                {activeToken.visit.treatmentReason && (
                  <p className="text-teal-900/80 text-[11px] mt-1 font-medium">
                    Purpose: {activeToken.visit.treatmentReason}
                  </p>
                )}
              </div>
            </div>

            {/* Live Queue Metrics: Wait Time + Patients Ahead */}
            <div className="space-y-3">
              {/* Expected Turn Time Highlight Box */}
              {activeToken.currentToken.estimatedTurnTime && (
                <div className="p-3.5 bg-emerald-50/90 border border-emerald-200 rounded-2xl text-left flex items-center justify-between shadow-xs">
                  <div>
                    <div className="flex items-center text-xs font-bold text-emerald-800 uppercase tracking-wider gap-1.5 mb-0.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Estimated Call Time</span>
                    </div>
                    <p className="text-xl font-extrabold text-emerald-950">
                      Around {activeToken.currentToken.estimatedTurnTime}
                    </p>
                    <p className="text-[11px] text-emerald-800/80 font-medium mt-0.5">
                      {activeToken.currentToken.patientsAhead === 0
                        ? "You are next in line! Please stay near the room."
                        : `${activeToken.currentToken.patientsAhead} patient${activeToken.currentToken.patientsAhead > 1 ? "s" : ""} ahead with ${activeToken.currentToken.assignedDoctorName}`}
                    </p>
                  </div>
                  <div className="px-2.5 py-1 bg-emerald-100 text-emerald-900 rounded-xl text-xs font-bold whitespace-nowrap">
                    in ~{activeToken.currentToken.estimatedTurnMinutes}m
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 bg-[#F1F7F5] rounded-2xl text-left border border-teal-100">
                  <div className="flex items-center text-xs text-teal-800 font-semibold mb-1">
                    <Clock className="w-3.5 h-3.5 mr-1" />
                    <span>Est. Wait Time</span>
                  </div>
                  <div className="text-2xl font-black text-teal-950">
                    {activeToken.estimate.status === "UNAVAILABLE" ? (
                      <span className="text-sm font-bold text-muted-foreground">Unavailable</span>
                    ) : (
                      <>
                        ~{(activeToken.currentToken.estimatedTurnMinutes && activeToken.currentToken.estimatedTurnMinutes > 0)
                          ? activeToken.currentToken.estimatedTurnMinutes
                          : (activeToken.estimate?.minutes && activeToken.estimate.minutes > 0)
                          ? activeToken.estimate.minutes
                          : Math.max(5, (activeToken.currentToken.patientsAhead + 1) * 12)}{" "}
                        <span className="text-xs font-normal text-muted-foreground">min</span>
                      </>
                    )}
                  </div>
                  <p className="text-[10px] text-teal-900/60 mt-0.5">Live dynamic calculation</p>
                </div>

                <div className="p-4 bg-[#F1F7F5] rounded-2xl text-left border border-teal-100">
                  <div className="flex items-center text-xs text-teal-800 font-semibold mb-1">
                    <HeartPulse className="w-3.5 h-3.5 mr-1" />
                    <span>Patients Ahead</span>
                  </div>
                  <div className="text-2xl font-black text-teal-950">
                    {activeToken.currentToken.patientsAhead}
                  </div>
                  <p className="text-[10px] text-teal-900/60 mt-0.5">In your department line</p>
                </div>
              </div>
            </div>

            {/* Live Queue Board: Serving Now, Next in Line, Completed */}
            <div className="p-4 bg-teal-50/50 rounded-2xl border border-teal-200/80 text-left space-y-3">
              <div className="flex items-center justify-between border-b border-teal-100 pb-2">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-800 block">
                    Live Queue Status Board
                  </span>
                  <p className="text-xs font-bold text-teal-950">
                    {activeToken.currentToken.departmentName} Line
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[9px] text-muted-foreground uppercase tracking-wider block font-medium">Dashboard ID</span>
                  <span className="font-mono text-xs font-black text-teal-900 bg-white border border-teal-200 px-2 py-0.5 rounded-md inline-block">
                    {activeToken.visit?.visitNumber}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {/* Serving Now */}
                <div className="p-2.5 bg-amber-50 rounded-xl border border-amber-200/80 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                    Serving Now
                  </span>
                  {activeToken.queueBoard?.serving && activeToken.queueBoard.serving.length > 0 ? (
                    <div className="space-y-1">
                      {activeToken.queueBoard.serving.map((s) => (
                        <div key={s.tokenId} className="flex items-center justify-between bg-white px-2 py-1 rounded-lg border border-amber-100 text-xs">
                          <span className="font-black text-amber-950">{s.number}</span>
                          <span className="text-[9px] font-bold text-amber-800 bg-amber-100 px-1 rounded">
                            {s.counterLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-amber-900/60 py-1">No token called</p>
                  )}
                </div>

                {/* Next in Line */}
                <div className="p-2.5 bg-white rounded-xl border border-teal-200 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-teal-900 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-teal-600" />
                    Next in Line
                  </span>
                  {activeToken.queueBoard?.waiting && activeToken.queueBoard.waiting.length > 0 ? (
                    <div className="space-y-1">
                      {activeToken.queueBoard.waiting.map((w) => (
                        <div
                          key={w.tokenId}
                          className={`flex items-center justify-between px-2 py-1 rounded-lg border text-xs ${
                            w.isCurrentPatient
                              ? "bg-teal-800 text-white font-black border-teal-900"
                              : "bg-teal-50/60 text-teal-950 font-bold border-teal-100"
                          }`}
                        >
                          <span className="flex items-center gap-1">
                            <span className={`text-[9px] w-3 ${w.isCurrentPatient ? "text-teal-200" : "text-teal-600"}`}>
                              #{w.position}
                            </span>
                            <span>{w.number}</span>
                          </span>
                          {w.isCurrentPatient && (
                            <span className="text-[8px] bg-amber-400 text-teal-950 font-black px-1.5 rounded-full uppercase">
                              You
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-teal-900/60 py-1">Line clear</p>
                  )}
                </div>

                {/* Recently Completed */}
                <div className="p-2.5 bg-gray-50 rounded-xl border border-gray-200 space-y-1.5">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-gray-700 flex items-center gap-1">
                    <CheckCircle2 className="w-2.5 h-2.5 text-teal-600" />
                    Completed
                  </span>
                  {activeToken.queueBoard?.completed && activeToken.queueBoard.completed.length > 0 ? (
                    <div className="space-y-1">
                      {activeToken.queueBoard.completed.map((c) => (
                        <div key={c.tokenId} className="flex items-center justify-between bg-white px-2 py-1 rounded-lg border border-gray-100 text-xs">
                          <span className="font-bold text-gray-800">{c.number}</span>
                          <span className="text-[9px] text-teal-700 font-semibold">Done ✓</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-gray-500 py-1">None yet</p>
                  )}
                </div>
              </div>
            </div>

            {/* QR Code for Phone Access */}
            {qrCodeDataUrl && (
              <div className="py-1 flex flex-col items-center">
                <img
                  src={qrCodeDataUrl}
                  alt="Live Queue QR Code"
                  className="w-36 h-36 rounded-xl border border-teal-100 p-1.5 shadow-sm"
                />
                <p className="text-[11px] font-semibold text-teal-900/70 mt-1">
                  Scan to take this live token dashboard with you
                </p>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <Link
                href="/"
                className="flex-1 py-3 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-xl text-sm flex items-center justify-center space-x-2 shadow-sm transition"
              >
                <span>Return to Main Dashboard</span>
                <ExternalLink className="w-4 h-4" />
              </Link>

              <Link
                href={`/track/${activeToken.rawLinkToken}`}
                className="py-3 px-4 bg-white border border-teal-300 hover:bg-teal-50 text-teal-900 font-bold rounded-xl text-sm flex items-center justify-center space-x-2 transition"
              >
                <span>Full Tracker</span>
              </Link>

              <button
                type="button"
                onClick={handleCopy}
                className="py-3 px-3 border border-teal-200 hover:bg-teal-50 text-teal-800 font-medium rounded-xl text-xs flex items-center justify-center space-x-1.5 transition"
              >
                {copied ? <Check className="w-4 h-4 text-teal-700" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>

              <button
                type="button"
                disabled={cancelling}
                onClick={handleCompleteAndBookNext}
                className="py-3 px-4 border border-teal-600 bg-teal-50 hover:bg-teal-100 text-teal-900 font-bold rounded-xl text-sm flex items-center justify-center space-x-1.5 transition disabled:opacity-50"
                title="Finish this visit and open booking for your next token"
              >
                <PlusCircle className="w-4 h-4 text-teal-800" />
                <span>{cancelling ? "Concluding..." : "Finish & Book Next"}</span>
              </button>
            </div>
          </div>
        )}

        {/* SELF-SERVICE BOOKING FORM (SHOWN WHEN PATIENT HAS NO ACTIVE TOKEN) */}
        {!hasActiveToken && !isCompletedToken && (
          <div className="bg-white rounded-3xl p-6 sm:p-10 border border-[#D1E5DE] shadow-sm space-y-6">
            <div className="border-b border-teal-100 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800 flex items-center gap-1.5">
                <HeartPulse className="w-4 h-4 text-teal-700" />
                Patient Self-Service Kiosk
              </span>
              <h1 className="text-2xl sm:text-3xl font-black text-teal-950 mt-1">
                Book Your Hospital Queue Token
              </h1>
              <p className="text-xs sm:text-sm text-teal-900/70 mt-1">
                Instant token generation. Tokens automatically expire once served, allowing you to book your next appointment seamlessly.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="p-4 bg-amber-50 border-2 border-amber-300 rounded-2xl text-amber-950 text-xs font-medium space-y-3 shadow-2xs"
              >
                <div className="flex items-start space-x-2.5">
                  <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-sm text-amber-950">Active Session Detected</p>
                    <p className="text-xs text-amber-900 mt-0.5 leading-relaxed">{error}</p>
                  </div>
                </div>

                {canForceNew && (
                  <div className="pt-2 border-t border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-amber-950 font-semibold">
                      Would you like to close your old booking and generate your new token now?
                    </span>
                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleBooking(true)}
                      className="px-4 py-2 bg-amber-700 hover:bg-amber-800 text-white rounded-xl font-bold text-xs shadow-sm flex items-center justify-center gap-1.5 shrink-0 transition"
                    >
                      {loading ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Closing Old & Generating New...</span>
                        </>
                      ) : (
                        <span>Close Old & Book Next Token &rarr;</span>
                      )}
                    </button>
                  </div>
                )}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label
                  htmlFor="patientName"
                  className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1"
                >
                  Full Name
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <User className="w-4 h-4 text-teal-700" />
                  </div>
                  <input
                    id="patientName"
                    type="text"
                    required
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Jeet Sharma"
                    className="block w-full pl-10 pr-3 py-2.5 border border-teal-200 rounded-xl text-teal-950 text-sm focus:ring-teal-700 focus:border-teal-700 font-medium"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="patientPhone"
                  className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1"
                >
                  Phone Number
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-muted-foreground">
                    <Phone className="w-4 h-4 text-teal-700" />
                  </div>
                  <input
                    id="patientPhone"
                    type="tel"
                    required
                    value={patientPhone}
                    onChange={(e) => setPatientPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="block w-full pl-10 pr-3 py-2.5 border border-teal-200 rounded-xl text-teal-950 text-sm focus:ring-teal-700 focus:border-teal-700 font-medium"
                  />
                </div>
                <p className="text-[11px] text-teal-900/60 mt-1">
                  Used as your account reference. Tokens expire upon completion so you can book your next visit anytime.
                </p>
              </div>

              {/* Service Selection: Doctor Consultation OR Lab Test */}
              {/* Department Choice */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-2">
                  Select Starting Department / Service
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setTargetDepartmentCode("C")}
                    className={`p-3.5 rounded-2xl border text-left flex items-start space-x-3 transition-all ${
                      targetDepartmentCode === "C"
                        ? "bg-gradient-to-br from-teal-50 to-emerald-50 border-teal-600 shadow-sm ring-2 ring-teal-600/20"
                        : "bg-white border-teal-200/90 hover:bg-teal-50/40 text-teal-900"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        targetDepartmentCode === "C" ? "bg-teal-800 text-white" : "bg-teal-100/70 text-teal-800"
                      }`}
                    >
                      <Stethoscope className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-teal-950">Doctor Consultation & OPD</p>
                      <p className="text-[11px] text-teal-800/80 mt-0.5">Specialist clinical rooms & doctors (C)</p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setTargetDepartmentCode("L")}
                    className={`p-3.5 rounded-2xl border text-left flex items-start space-x-3 transition-all ${
                      targetDepartmentCode === "L"
                        ? "bg-gradient-to-br from-teal-50 to-emerald-50 border-teal-600 shadow-sm ring-2 ring-teal-600/20"
                        : "bg-white border-teal-200/90 hover:bg-teal-50/40 text-teal-900"
                    }`}
                  >
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        targetDepartmentCode === "L" ? "bg-teal-800 text-white" : "bg-teal-100/70 text-teal-800"
                      }`}
                    >
                      <HeartPulse className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-extrabold text-sm text-teal-950">Diagnostic Laboratory</p>
                      <p className="text-[11px] text-teal-800/80 mt-0.5">Blood tests, panels & pathology (L)</p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Subtopic: Doctor Specialty (if C) OR Lab Test (if L) */}
              {targetDepartmentCode === "C" ? (
                <div className="relative">
                  <label
                    htmlFor="doctorSpecialty"
                    className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1.5"
                  >
                    Select Doctor Specialty
                  </label>
                  
                  {/* Custom Dropdown Trigger */}
                  <button
                    type="button"
                    onClick={() => setSpecialtyMenuOpen(!specialtyMenuOpen)}
                    className={`w-full px-4 py-3 bg-white border rounded-2xl text-left flex items-center justify-between transition shadow-2xs ${
                      specialtyMenuOpen
                        ? "border-teal-600 ring-2 ring-teal-600/20"
                        : "border-teal-300/90 hover:border-teal-400"
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-bold text-sm text-teal-950 truncate">{doctorSpecialty}</p>
                      <p className="text-[11px] text-teal-800/75 truncate mt-0.5">
                        {DOCTOR_SPECIALTIES.find((s) => s.label === doctorSpecialty)?.desc || "Specialist clinical care"}
                      </p>
                    </div>
                    <div className="w-7 h-7 rounded-lg bg-teal-50 flex items-center justify-center shrink-0 text-teal-800">
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          specialtyMenuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {/* Custom Dropdown Menu */}
                  {specialtyMenuOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-2 p-2 bg-white/95 backdrop-blur-md border border-teal-200 rounded-2xl shadow-xl space-y-1 animate-in fade-in zoom-in-95 duration-100 max-h-72 overflow-y-auto">
                      {DOCTOR_SPECIALTIES.map((spec) => {
                        const isSelected = doctorSpecialty === spec.label;
                        return (
                          <button
                            key={spec.id}
                            type="button"
                            onClick={() => {
                              setDoctorSpecialty(spec.label);
                              setSpecialtyMenuOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl text-left flex items-start space-x-3 transition-colors ${
                              isSelected
                                ? "bg-teal-50 text-teal-950 border border-teal-200"
                                : "hover:bg-teal-50/50 text-teal-900 border border-transparent"
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                isSelected ? "bg-teal-800 text-white" : "bg-teal-100/60 text-teal-700"
                              }`}
                            >
                              <Stethoscope className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between">
                                <p className="font-bold text-xs text-teal-950">{spec.label}</p>
                                {isSelected && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-teal-200/80 text-teal-900 rounded">
                                    Selected
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-teal-800/80 mt-0.5 leading-snug">{spec.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              ) : (
                <div className="relative">
                  <label
                    htmlFor="labTestType"
                    className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1.5"
                  >
                    Select Laboratory Test
                  </label>
                  
                  {/* Custom Dropdown Trigger for Lab */}
                  <button
                    type="button"
                    onClick={() => setLabMenuOpen(!labMenuOpen)}
                    className={`w-full px-4 py-3 bg-white border rounded-2xl text-left flex items-center justify-between transition shadow-2xs ${
                      labMenuOpen
                        ? "border-teal-600 ring-2 ring-teal-600/20"
                        : "border-teal-300/90 hover:border-teal-400"
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <p className="font-bold text-sm text-teal-950 truncate">{labTestType}</p>
                      <p className="text-[11px] text-teal-800/75 truncate mt-0.5">
                        {LAB_TESTS.find((t) => t.label === labTestType)?.desc || "Diagnostic investigation"}
                      </p>
                    </div>
                    <div className="w-7 h-7 rounded-lg bg-teal-50 flex items-center justify-center shrink-0 text-teal-800">
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          labMenuOpen ? "rotate-180" : ""
                        }`}
                      />
                    </div>
                  </button>

                  {/* Custom Dropdown Menu for Lab */}
                  {labMenuOpen && (
                    <div className="absolute left-0 right-0 z-30 mt-2 p-2 bg-white/95 backdrop-blur-md border border-teal-200 rounded-2xl shadow-xl space-y-1 animate-in fade-in zoom-in-95 duration-100 max-h-72 overflow-y-auto">
                      {LAB_TESTS.map((test) => {
                        const isSelected = labTestType === test.label;
                        return (
                          <button
                            key={test.id}
                            type="button"
                            onClick={() => {
                              setLabTestType(test.label);
                              setLabMenuOpen(false);
                            }}
                            className={`w-full p-2.5 rounded-xl text-left flex items-start space-x-3 transition-colors ${
                              isSelected
                                ? "bg-teal-50 text-teal-950 border border-teal-200"
                                : "hover:bg-teal-50/50 text-teal-900 border border-transparent"
                            }`}
                          >
                            <div
                              className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                isSelected ? "bg-teal-800 text-white" : "bg-teal-100/60 text-teal-700"
                              }`}
                            >
                              <HeartPulse className="w-3.5 h-3.5" />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between">
                                <p className="font-bold text-xs text-teal-950">{test.label}</p>
                                {isSelected && (
                                  <span className="text-[10px] font-bold px-1.5 py-0.5 bg-teal-200/80 text-teal-900 rounded">
                                    Selected
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-teal-800/80 mt-0.5 leading-snug">{test.desc}</p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Specific Symptoms / Notes */}
              <div>
                <label
                  htmlFor="customNotes"
                  className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1"
                >
                  Specific Symptoms / Clinical Notes (Optional)
                </label>
                <div className="relative rounded-xl shadow-sm">
                  <div className="absolute inset-y-0 left-0 pl-3.5 pt-3 pointer-events-none text-muted-foreground">
                    <FileText className="w-4 h-4 text-teal-700" />
                  </div>
                  <input
                    id="customNotes"
                    type="text"
                    value={customNotes}
                    onChange={(e) => setCustomNotes(e.target.value)}
                    placeholder={
                      targetDepartmentCode === "C"
                        ? "e.g. Chest pain for 2 days, seasonal allergies, routine check..."
                        : "e.g. Fasting 10 hours, doctor prescription, routine blood check..."
                    }
                    className="block w-full pl-10 pr-3 py-2.5 border border-teal-200 rounded-xl text-teal-950 text-sm focus:ring-teal-700 focus:border-teal-700 font-medium"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-4 rounded-xl text-white font-black text-sm bg-teal-800 hover:bg-teal-900 focus:ring-2 focus:ring-teal-700 shadow-sm transition disabled:opacity-50 flex items-center justify-center space-x-2"
              >
                <Calendar className="w-4 h-4" />
                <span>{loading ? "Generating Digital Token..." : "Confirm Booking & Generate Token"}</span>
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
