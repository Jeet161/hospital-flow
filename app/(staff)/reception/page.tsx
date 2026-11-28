"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { UserCheck, Printer, Copy, Check, AlertCircle, LogIn } from "lucide-react";

interface RegisterResponse {
  visit: {
    id: string;
    visitNumber: string;
  };
  token: {
    id: string;
    number: string;
    departmentName: string;
  };
  tracker: {
    rawLinkToken: string;
  };
}

const DOCTOR_SPECIALTIES = [
  { id: "general", label: "General Medicine / Physician", desc: "Common illnesses, flu, fever & health checkup" },
  { id: "cardiology", label: "Cardiology (Heart & Chest)", desc: "Chest pain, blood pressure, heart health" },
  { id: "orthopedics", label: "Orthopedics (Bones & Joints)", desc: "Fractures, joint pain, backache & mobility" },
  { id: "pediatrics", label: "Pediatrics (Child Healthcare)", desc: "Infant, child & teen health, vaccinations" },
  { id: "dermatology", label: "Dermatology (Skin & Allergy)", desc: "Skin rashes, allergies, hair & acne treatment" },
];

const LAB_TESTS = [
  { id: "cbc", label: "Complete Blood Count (CBC)", desc: "Hemoglobin, WBC, platelet count & infection check" },
  { id: "lipid", label: "Lipid Profile & Cholesterol Panel", desc: "Total cholesterol, HDL, LDL & triglycerides" },
  { id: "diabetes", label: "Blood Glucose / HbA1c (Diabetes)", desc: "Fasting blood sugar & 3-month sugar average" },
  { id: "lft_kft", label: "Liver & Kidney Function (LFT / KFT)", desc: "Creatinine, urea, bilirubin & liver enzymes" },
  { id: "thyroid", label: "Thyroid Profile (T3, T4, TSH)", desc: "Thyroid gland hormones & metabolism check" },
  { id: "urine", label: "Urine Routine & Microscopy", desc: "UTI, kidney stone screening & protein check" },
];

export default function ReceptionPage() {
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [treatmentReason, setTreatmentReason] = useState("");
  const [targetDepartmentCode, setTargetDepartmentCode] = useState("C");
  const [doctorSpecialty, setDoctorSpecialty] = useState("General Medicine / Physician");
  const [labTestType, setLabTestType] = useState("Complete Blood Count (CBC)");
  const [customNotes, setCustomNotes] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isAuthError, setIsAuthError] = useState(false);
  const [successResult, setSuccessResult] = useState<RegisterResponse | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Optimistic idempotency key: generated on component load or after reset
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsAuthError(false);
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
      const res = await fetch("/api/visits", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": idempotencyKey,
        },
        body: JSON.stringify({
          patientName: patientName || undefined,
          patientPhone: patientPhone || undefined,
          treatmentReason: calculatedReason,
          targetDepartmentCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401 || data.error?.code === "AUTH_ERROR") {
          setIsAuthError(true);
          throw new Error("You must be logged in as Reception or Admin staff to register patients.");
        }
        throw new Error(data.error?.message || "Registration failed");
      }

      setSuccessResult(data);

      // Generate QR Code data URL for the tracker link
      const trackerUrl = `${window.location.origin}/track/${data.tracker.rawLinkToken}`;
      const qr = await QRCode.toDataURL(trackerUrl, { width: 200, margin: 1 });
      setQrDataUrl(qr);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error during registration");
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setPatientName("");
    setPatientPhone("");
    setTreatmentReason("");
    setCustomNotes("");
    setSuccessResult(null);
    setQrDataUrl(null);
    setIdempotencyKey(crypto.randomUUID());
  };

  const handleCopyLink = () => {
    if (successResult) {
      const url = `${window.location.origin}/track/${successResult.tracker.rawLinkToken}`;
      navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="min-h-screen bg-[#F1F7F5] py-10 px-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <header className="flex items-center justify-between border-b border-teal-200 pb-4">
          <div>
            <h1 className="text-2xl font-black text-teal-950">Reception Desk</h1>
            <p className="text-sm text-teal-900/70">
              Register arriving patient and issue first department token
            </p>
          </div>
          <div className="flex items-center space-x-3">
            <Link
              href="/login"
              className="text-xs font-semibold text-teal-800 hover:text-teal-950 flex items-center bg-white px-2.5 py-1.5 rounded-lg border border-teal-200 shadow-sm"
            >
              <LogIn className="w-3.5 h-3.5 mr-1" />
              Staff Login
            </Link>
            <span className="px-3 py-1 bg-teal-100 text-teal-900 font-bold text-xs rounded-full">
              Desk Active
            </span>
          </div>
        </header>

        {error && (
          <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center">
              <AlertCircle className="w-5 h-5 mr-2 flex-shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
            {isAuthError && (
              <Link
                href="/login"
                className="px-3 py-1.5 bg-teal-800 hover:bg-teal-900 text-white rounded-lg text-xs font-bold inline-flex items-center justify-center flex-shrink-0"
              >
                Sign In as Reception Staff
              </Link>
            )}
          </div>
        )}

        {!successResult ? (
          <div className="bg-white rounded-2xl p-8 border border-[#D1E5DE] shadow-sm">
            <form onSubmit={handleRegister} className="space-y-6">
              <div>
                <label htmlFor="patientName" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                  Patient Name (Optional)
                </label>
                <input
                  id="patientName"
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="e.g. Jane Doe"
                  className="w-full px-4 py-2 border border-teal-200 rounded-lg text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm"
                />
              </div>

              <div>
                <label htmlFor="patientPhone" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                  Phone Number (Optional)
                </label>
                <input
                  id="patientPhone"
                  type="tel"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full px-4 py-2 border border-teal-200 rounded-lg text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm"
                />
              </div>

              {/* Department / Primary Category: Doctor or Lab */}
              <div>
                <label htmlFor="targetDept" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                  Initial Service Required
                </label>
                <select
                  id="targetDept"
                  value={targetDepartmentCode}
                  onChange={(e) => setTargetDepartmentCode(e.target.value)}
                  className="w-full px-4 py-2.5 border border-teal-200 rounded-xl text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm bg-white font-bold shadow-2xs"
                >
                  <option value="C">Doctor Consultation & OPD (C)</option>
                  <option value="L">Diagnostic Laboratory (L)</option>
                </select>
              </div>

              {/* Subtopic: Doctor Specialty (if C) OR Lab Test (if L) */}
              {targetDepartmentCode === "C" ? (
                <div>
                  <label htmlFor="doctorSpecialty" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                    Select Doctor Specialty
                  </label>
                  <select
                    id="doctorSpecialty"
                    value={doctorSpecialty}
                    onChange={(e) => setDoctorSpecialty(e.target.value)}
                    className="w-full px-4 py-2.5 border border-teal-200 rounded-xl text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm bg-white font-medium shadow-2xs"
                  >
                    {DOCTOR_SPECIALTIES.map((spec) => (
                      <option key={spec.id} value={spec.label}>
                        {spec.label} — {spec.desc}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div>
                  <label htmlFor="labTestType" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                    Select Laboratory Test
                  </label>
                  <select
                    id="labTestType"
                    value={labTestType}
                    onChange={(e) => setLabTestType(e.target.value)}
                    className="w-full px-4 py-2.5 border border-teal-200 rounded-xl text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm bg-white font-medium shadow-2xs"
                  >
                    {LAB_TESTS.map((test) => (
                      <option key={test.id} value={test.label}>
                        {test.label} — {test.desc}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label htmlFor="customNotes" className="block text-xs font-bold uppercase tracking-wider text-teal-900 mb-1">
                  Symptoms / Clinical Notes (Optional)
                </label>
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
                  className="w-full px-4 py-2 border border-teal-200 rounded-lg text-teal-950 focus:ring-teal-700 focus:border-teal-700 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl text-white font-bold text-sm bg-teal-800 hover:bg-teal-900 focus:ring-2 focus:ring-teal-700 shadow-sm transition disabled:opacity-50"
              >
                {loading ? "Registering Patient..." : "Register & Issue Digital Token"}
              </button>
            </form>
          </div>
        ) : (
          /* Printable Token Slip Card */
          <div className="bg-white rounded-2xl p-8 border-2 border-teal-600 shadow-md space-y-6 text-center">
            <div className="border-b border-teal-100 pb-4">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-800">
                HospitalFlow Patient Slip
              </span>
              <p className="text-xs text-muted-foreground font-mono mt-1">
                Visit ID: {successResult.visit.visitNumber}
              </p>
            </div>

            <div>
              <p className="text-xs text-teal-900/60 font-semibold uppercase">Your First Token</p>
              <h2 className="text-6xl font-black text-teal-950 mt-1">
                {successResult.token.number}
              </h2>
              <p className="text-sm font-bold text-teal-800 mt-2">
                {successResult.token.departmentName}
              </p>
            </div>

            {/* QR Code */}
            {qrDataUrl && (
              <div className="py-2 flex flex-col items-center">
                <img src={qrDataUrl} alt="Patient Tracker QR Code" className="w-44 h-44 rounded-xl border border-teal-100 p-2" />
                <p className="text-xs text-teal-900/70 mt-2">Scan with phone camera to track wait time</p>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 pt-2 no-print">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-lg text-sm flex items-center justify-center space-x-2"
              >
                <Printer className="w-4 h-4" />
                <span>Print Token Slip</span>
              </button>

              <button
                type="button"
                onClick={handleCopyLink}
                className="flex-1 py-2.5 px-4 border border-teal-300 hover:bg-teal-50 text-teal-900 font-bold rounded-lg text-sm flex items-center justify-center space-x-2"
              >
                {copied ? <Check className="w-4 h-4 text-teal-700" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? "Link Copied!" : "Copy Tracker Link"}</span>
              </button>
            </div>

            <div className="pt-4 no-print flex items-center justify-center space-x-4">
              <Link
                href={`/track/${successResult.tracker.rawLinkToken}`}
                target="_blank"
                className="text-sm font-bold text-teal-800 hover:underline"
              >
                Open Patient Tracker &rarr;
              </Link>
              <span className="text-teal-300">•</span>
              <button
                type="button"
                onClick={handleReset}
                className="text-sm font-semibold text-teal-800 hover:underline"
              >
                Register Next Patient
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
