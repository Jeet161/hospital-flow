import { prisma } from "../lib/db";
import { DepartmentCode, CounterStatus, StaffRole } from "../lib/generated/client";
import bcrypt from "bcryptjs";

async function main() {
  console.log("Seeding clinical departments with dedicated doctors and emergency relief staff...");

  // 1. Seed 5 Departments with specific doctors and specialties + dedicated emergency relief counters
  const departmentsData = [
    {
      code: DepartmentCode.R,
      name: "Registration & Triage",
      sortOrder: 1,
      defaultServiceMinutes: 3,
      counters: [
        { label: "Intake Counter 1", doctorName: "Sister Ananya (Triage Nurse)", specialty: "General Triage & Vitals" },
        { label: "Intake Counter 2", doctorName: "Staff Nurse Vikram", specialty: "Priority Admissions" },
      ],
    },
    {
      code: DepartmentCode.C,
      name: "Consultation & OPD",
      sortOrder: 2,
      defaultServiceMinutes: 10,
      counters: [
        { label: "Room 101 — General Medicine (Lead)", doctorName: "Dr. Priya Nair, MBBS", specialty: "General Medicine / Physician" },
        { label: "Room 102 — General Medicine (Secondary)", doctorName: "Dr. Amit Verma, MD", specialty: "General Medicine / Physician" },
        { label: "Room 103 — Cardiology (Lead)", doctorName: "Dr. A. K. Sharma, MD", specialty: "Cardiology (Heart & Chest)" },
        { label: "Room 104 — Cardiology (Secondary)", doctorName: "Dr. Sneha Kulkarni, DM", specialty: "Cardiology (Heart & Chest)" },
        { label: "Room 105 — Orthopedics (Lead)", doctorName: "Dr. Vikram Malhotra, MS", specialty: "Orthopedics (Bones & Joints)" },
        { label: "Room 106 — Orthopedics (Secondary)", doctorName: "Dr. Rohan Mehra, MS", specialty: "Orthopedics (Bones & Joints)" },
        { label: "Room 107 — Pediatrics (Lead)", doctorName: "Dr. Rajesh Iyer, MD", specialty: "Pediatrics (Child Healthcare)" },
        { label: "Room 108 — Pediatrics (Secondary)", doctorName: "Dr. Meera Nambiar, DNB", specialty: "Pediatrics (Child Healthcare)" },
        { label: "Room 109 — Dermatology (Lead)", doctorName: "Dr. Ananya Roy, MD", specialty: "Dermatology (Skin & Allergy)" },
        { label: "Room 110 — Dermatology (Secondary)", doctorName: "Dr. Farhan Siddiqui, MD", specialty: "Dermatology (Skin & Allergy)" },
      ],
    },
    {
      code: DepartmentCode.L,
      name: "Laboratory & Diagnostics",
      sortOrder: 3,
      defaultServiceMinutes: 5,
      counters: [
        { label: "Lab Bench 1 — Complete Blood Count (Lead)", doctorName: "Dr. Meena Swaminathan (Senior Pathologist)", specialty: "Complete Blood Count (CBC)" },
        { label: "Lab Bench 2 — Complete Blood Count (Secondary)", doctorName: "Technician Alok Roy", specialty: "Complete Blood Count (CBC)" },
        { label: "Lab Bench 3 — Lipid Profile (Lead)", doctorName: "Dr. S. K. Roy (Biochemist)", specialty: "Lipid Profile & Cholesterol Panel" },
        { label: "Lab Bench 4 — Lipid Profile (Secondary)", doctorName: "Technician Ritu Sharma", specialty: "Lipid Profile & Cholesterol Panel" },
        { label: "Lab Bench 5 — Blood Glucose & HbA1c (Lead)", doctorName: "Dr. Ramesh Gupta (Clinical Biochemist)", specialty: "Blood Glucose / HbA1c (Diabetes)" },
        { label: "Lab Bench 6 — Blood Glucose & HbA1c (Secondary)", doctorName: "Technician Priya Singh", specialty: "Blood Glucose / HbA1c (Diabetes)" },
        { label: "Lab Bench 7 — Liver & Kidney Function (Lead)", doctorName: "Dr. Kavita Verma (Pathologist)", specialty: "Liver & Kidney Function (LFT / KFT)" },
        { label: "Lab Bench 8 — Liver & Kidney Function (Secondary)", doctorName: "Technician Deepak Joshi", specialty: "Liver & Kidney Function (LFT / KFT)" },
        { label: "Lab Bench 9 — Thyroid Profile (Lead)", doctorName: "Dr. Neha Saxena (Endocrine Biochemist)", specialty: "Thyroid Profile (T3, T4, TSH)" },
        { label: "Lab Bench 10 — Thyroid Profile (Secondary)", doctorName: "Technician Sandeep Nair", specialty: "Thyroid Profile (T3, T4, TSH)" },
        { label: "Lab Bench 11 — Urine Routine & Micro (Lead)", doctorName: "Dr. Sanjay Patel (Microbiologist)", specialty: "Urine Routine & Microscopy" },
        { label: "Lab Bench 12 — Urine Routine & Micro (Secondary)", doctorName: "Technician Pooja Sharma", specialty: "Urine Routine & Microscopy" },
      ],
    },
    {
      code: DepartmentCode.P,
      name: "Pharmacy & Dispensing",
      sortOrder: 4,
      defaultServiceMinutes: 4,
      counters: [
        { label: "Pharma Counter 1", doctorName: "Pharmacist Deepika Sen", specialty: "Prescription Dispensing" },
        { label: "Pharma Counter 2 - Rapid Refill", doctorName: "Pharmacist Rohan Mehta", specialty: "Emergency & Rapid Refills" },
      ],
    },
    {
      code: DepartmentCode.K,
      name: "Checkout & Discharge",
      sortOrder: 5,
      defaultServiceMinutes: 2,
      counters: [
        { label: "Billing & Discharge Desk 1", doctorName: "Officer Neha Joshi", specialty: "Discharge & Insurance Approvals" },
      ],
    },
  ];

  const departmentMap = new Map<DepartmentCode, string>();

  for (const dept of departmentsData) {
    const upsertedDept = await prisma.department.upsert({
      where: { code: dept.code },
      create: {
        code: dept.code,
        name: dept.name,
        sortOrder: dept.sortOrder,
        defaultServiceMinutes: dept.defaultServiceMinutes,
      },
      update: {
        name: dept.name,
        sortOrder: dept.sortOrder,
        defaultServiceMinutes: dept.defaultServiceMinutes,
      },
    });

    departmentMap.set(dept.code, upsertedDept.id);

    for (const c of dept.counters) {
      const existingCounter = await prisma.counter.findFirst({
        where: { departmentId: upsertedDept.id, label: c.label },
      });

      if (!existingCounter) {
        await prisma.counter.create({
          data: {
            departmentId: upsertedDept.id,
            label: c.label,
            status: CounterStatus.OPEN,
            doctorName: c.doctorName,
            doctorAvailable: true,
            specialty: c.specialty,
            onEmergencyLeave: false,
          },
        });
      } else {
        await prisma.counter.update({
          where: { id: existingCounter.id },
          data: {
            doctorName: c.doctorName,
            specialty: c.specialty,
            status: CounterStatus.OPEN,
            doctorAvailable: true,
            onEmergencyLeave: false,
          },
        });
      }
    }
  }

  // Staff users
  const passwordHash = await bcrypt.hash("HospitalFlow2026!", 10);

  const staffAccounts = [
    { username: "admin", role: StaffRole.ADMIN, deptCode: null },
    { username: "reception", role: StaffRole.RECEPTION, deptCode: DepartmentCode.R },
    { username: "doctor_consult", role: StaffRole.DEPARTMENT, deptCode: DepartmentCode.C },
    { username: "lab_tech", role: StaffRole.DEPARTMENT, deptCode: DepartmentCode.L },
    { username: "pharmacist", role: StaffRole.DEPARTMENT, deptCode: DepartmentCode.P },
    { username: "cashier", role: StaffRole.DEPARTMENT, deptCode: DepartmentCode.K },
  ];

  for (const staff of staffAccounts) {
    const deptId = staff.deptCode ? departmentMap.get(staff.deptCode) : null;
    await prisma.staffUser.upsert({
      where: { username: staff.username },
      create: {
        username: staff.username,
        passwordHash,
        role: staff.role,
        departmentId: deptId ?? null,
      },
      update: {
        passwordHash,
        role: staff.role,
        departmentId: deptId ?? null,
      },
    });
  }

  console.log("Successfully seeded departments with named doctors, clinical specialties, and emergency relief doctors!");
}

main()
  .catch(console.error)
  .finally(async () => {
    await prisma.$disconnect();
  });
