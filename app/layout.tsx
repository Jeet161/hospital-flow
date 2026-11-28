import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "HospitalFlow | Patient Queue & Flow System",
  description: "One visit ID, one token per department, and a wait time patients can trust.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-teal-700 selection:text-white">
        {children}
      </body>
    </html>
  );
}
