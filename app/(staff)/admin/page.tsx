"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Clock, Users, Activity, Sliders, ArrowUpRight, CheckCircle2 } from "lucide-react";

interface Counter {
  id: string;
  label: string;
  status: "OPEN" | "CLOSED";
  doctorAvailable: boolean;
}

interface DepartmentOverview {
  id: string;
  code: string;
  name: string;
  waitingCount: number;
  inServiceCount: number;
  oldestWaitMinutes: number;
  openCountersCount: number;
  totalCountersCount: number;
  isCongested: boolean;
  congestionReason: string | null;
  counters: Counter[];
}

interface WhatIfComparison {
  tokenId: string;
  tokenNumber: string;
  beforeMinutes: number | null;
  afterMinutes: number | null;
  deltaMinutes: number | null;
}

interface FlowAnalytics {
  windowHours: number;
  servicePointDistribution: Record<string, { waiting: number; inService: number; departmentName: string }>;
  processingByHour: Array<{ hour: number; avgMinutes: number; count: number }>;
  transitions: Array<{ transition: string; count: number }>;
  totalActivePatients: number;
}

export default function AdminDashboardPage() {
  const [departments, setDepartments] = useState<DepartmentOverview[]>([]);
  const [flowData, setFlowData] = useState<FlowAnalytics | null>(null);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");
  const [selectedCounterId, setSelectedCounterId] = useState<string>("");
  const [whatIfSimulation, setWhatIfSimulation] = useState<WhatIfComparison[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [appliedMessage, setAppliedMessage] = useState<string | null>(null);

  const fetchDashboard = async () => {
    try {
      const [dashRes, flowRes] = await Promise.all([
        fetch("/api/admin/dashboard"),
        fetch("/api/admin/flow?window=24"),
      ]);

      if (dashRes.ok) {
        const dJson = await dashRes.json();
        setDepartments(dJson.departments);
        if (!selectedDeptId && dJson.departments.length > 0) {
          setSelectedDeptId(dJson.departments[0].id);
        }
      }

      if (flowRes.ok) {
        const fJson = await flowRes.json();
        setFlowData(fJson);
      }
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboard();
    const interval = setInterval(fetchDashboard, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleSimulate = async () => {
    if (!selectedDeptId || !selectedCounterId) return;
    setSimulating(true);
    setAppliedMessage(null);
    try {
      const res = await fetch("/api/admin/what-if", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          departmentId: selectedDeptId,
          counterId: selectedCounterId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setWhatIfSimulation(data.comparison);
      }
    } finally {
      setSimulating(false);
    }
  };

  const handleApplyWhatIf = async () => {
    if (!selectedCounterId) return;
    try {
      await fetch(`/api/counters/${selectedCounterId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "OPEN", doctorAvailable: true }),
      });
      setAppliedMessage("Counter opened successfully! Wait times recomputed.");
      setWhatIfSimulation(null);
      await fetchDashboard();
    } catch {
      // error handled
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F1F7F5] flex items-center justify-center p-6">
        <p className="text-sm font-semibold text-teal-900">Loading admin operations console...</p>
      </div>
    );
  }

  const selectedDept = departments.find((d) => d.id === selectedDeptId);
  const closedCounters = selectedDept?.counters.filter((c) => c.status === "CLOSED") || [];

  return (
    <div className="min-h-screen bg-[#F1F7F5] py-8 px-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header */}
        <header className="flex items-center justify-between border-b border-teal-200 pb-4">
          <div>
            <h1 className="text-3xl font-black text-teal-950">Executive Operations Console</h1>
            <p className="text-sm text-teal-900/70 mt-1">
              Live hospital capacity, congestion ranking, and proactive what-if simulation
            </p>
          </div>
          <span className="px-3 py-1 bg-teal-100 text-teal-900 font-bold text-xs rounded-full">
            Auto-refresh 5s
          </span>
        </header>

        {/* Department Overview Cards */}
        <section className="space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-teal-900">
            Department Flow & Congestion Status
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
            {departments.map((dept) => (
              <div
                key={dept.id}
                className={`p-5 rounded-2xl bg-white border transition shadow-sm ${
                  dept.isCongested
                    ? "border-amber-400 bg-amber-50/20 ring-1 ring-amber-300"
                    : "border-[#D1E5DE]"
                }`}
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-teal-100 text-teal-800">
                    {dept.code}
                  </span>
                  {dept.isCongested && (
                    <span className="inline-flex items-center text-[10px] font-extrabold uppercase bg-amber-500 text-white px-2 py-0.5 rounded-full">
                      Congested
                    </span>
                  )}
                </div>

                <h3 className="font-extrabold text-teal-950 text-base">{dept.name}</h3>

                <div className="mt-4 space-y-2 text-xs">
                  <div className="flex justify-between text-teal-900/70">
                    <span>Waiting:</span>
                    <strong className="text-teal-950 font-bold">{dept.waitingCount} patients</strong>
                  </div>
                  <div className="flex justify-between text-teal-900/70">
                    <span>Oldest Wait:</span>
                    <strong className="text-teal-950 font-bold">{dept.oldestWaitMinutes} min</strong>
                  </div>
                  <div className="flex justify-between text-teal-900/70">
                    <span>Open Capacity:</span>
                    <strong className="text-teal-950 font-bold">
                      {dept.openCountersCount} / {dept.totalCountersCount} desks
                    </strong>
                  </div>
                </div>

                {dept.congestionReason && (
                  <p className="mt-3 text-[11px] text-amber-800 bg-amber-100/60 p-2 rounded-lg font-medium">
                    {dept.congestionReason}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>

        {/* What-If Simulation Engine Panel */}
        <section className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-teal-100 pb-4">
            <div>
              <div className="flex items-center space-x-2">
                <Sliders className="w-5 h-5 text-teal-800" />
                <h2 className="text-lg font-black text-teal-950">
                  What-If Capacity Simulator
                </h2>
              </div>
              <p className="text-xs text-teal-900/70 mt-1">
                Preview immediate wait-time drop across all waiting patients before opening an idle counter
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold uppercase text-teal-900 mb-1">
                Department
              </label>
              <select
                value={selectedDeptId}
                onChange={(e) => {
                  setSelectedDeptId(e.target.value);
                  setSelectedCounterId("");
                  setWhatIfSimulation(null);
                }}
                className="w-full px-3 py-2 border border-teal-200 rounded-lg text-sm bg-white font-medium"
              >
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase text-teal-900 mb-1">
                Closed Counter to Open
              </label>
              <select
                value={selectedCounterId}
                onChange={(e) => setSelectedCounterId(e.target.value)}
                className="w-full px-3 py-2 border border-teal-200 rounded-lg text-sm bg-white font-medium"
              >
                <option value="">Select counter...</option>
                {closedCounters.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="button"
                disabled={!selectedCounterId || simulating}
                onClick={handleSimulate}
                className="w-full py-2.5 px-4 bg-teal-800 hover:bg-teal-900 text-white font-bold rounded-lg text-sm transition disabled:opacity-50"
              >
                {simulating ? "Simulating..." : "Preview Wait-Time Impact"}
              </button>
            </div>
          </div>

          {appliedMessage && (
            <div className="p-3 bg-teal-50 border border-teal-200 text-teal-900 text-xs font-bold rounded-lg flex items-center">
              <CheckCircle2 className="w-4 h-4 mr-2 text-teal-700" />
              <span>{appliedMessage}</span>
            </div>
          )}

          {/* What-If Before vs After Table */}
          {whatIfSimulation && (
            <div className="space-y-4 pt-4 border-t border-teal-100">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-extrabold text-teal-950">
                  Simulation Outcome: {whatIfSimulation.length} Affected Waiting Patients
                </h3>
                <button
                  type="button"
                  onClick={handleApplyWhatIf}
                  className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-lg transition shadow-sm"
                >
                  Apply & Open Counter
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-teal-100">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50 text-teal-900 font-bold uppercase">
                    <tr>
                      <th className="p-3">Patient Token</th>
                      <th className="p-3">Current Wait</th>
                      <th className="p-3">Simulated Wait</th>
                      <th className="p-3">Time Saved</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-100 font-medium">
                    {whatIfSimulation.map((sim) => (
                      <tr key={sim.tokenId} className="hover:bg-teal-50/50">
                        <td className="p-3 font-bold font-mono text-teal-950">{sim.tokenNumber}</td>
                        <td className="p-3 text-teal-900">{sim.beforeMinutes ?? "N/A"} min</td>
                        <td className="p-3 font-bold text-teal-800">{sim.afterMinutes ?? "N/A"} min</td>
                        <td className="p-3 text-emerald-700 font-bold">
                          {sim.deltaMinutes !== null && sim.deltaMinutes < 0
                            ? `${Math.abs(sim.deltaMinutes)} min faster`
                            : "No change"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>

        {/* Service-Point Flow Distribution */}
        {flowData && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-teal-950">
                Service-Point Stage Distribution ({flowData.totalActivePatients} Active)
              </h3>
              <div className="space-y-3">
                {Object.entries(flowData.servicePointDistribution).map(([code, pt]) => (
                  <div key={code} className="p-3 bg-teal-50/50 rounded-xl border border-teal-100 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-bold text-teal-950">{pt.departmentName} ({code})</span>
                    </div>
                    <div className="space-x-4">
                      <span className="text-teal-800 font-medium">{pt.waiting} Waiting</span>
                      <span className="text-amber-700 font-bold">{pt.inService} In Service</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-3xl p-6 border border-[#D1E5DE] shadow-sm space-y-4">
              <h3 className="text-sm font-extrabold text-teal-950">
                Observed Inter-Stage Movement (Last 24h)
              </h3>
              <div className="overflow-x-auto rounded-xl border border-teal-100">
                <table className="w-full text-left text-xs">
                  <thead className="bg-teal-50 text-teal-900 font-bold uppercase">
                    <tr>
                      <th className="p-3">Department Transfer</th>
                      <th className="p-3">Transferred Patients</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-teal-100 font-medium">
                    {flowData.transitions.length === 0 ? (
                      <tr>
                        <td colSpan={2} className="p-3 text-center text-muted-foreground">
                          No inter-department transfers recorded in window.
                        </td>
                      </tr>
                    ) : (
                      flowData.transitions.map((t, idx) => (
                        <tr key={idx}>
                          <td className="p-3 font-mono font-bold text-teal-950">{t.transition}</td>
                          <td className="p-3 text-teal-900 font-bold">{t.count} patients</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
