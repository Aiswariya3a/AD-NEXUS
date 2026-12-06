import type { Metadata } from "next";
import ExperienceShell from "@/features/shell/ExperienceShell";
import "./globals.css";

// Typeface is still pending (DESIGN.md §4); the system sans-serif is used until it is chosen.
export const metadata: Metadata = {
  title: "AD NEXUS",
  description: "AD NEXUS visitor experience, AI & Data Science Department",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        <ExperienceShell>{children}</ExperienceShell>
      </body>
    </html>
  );
}
