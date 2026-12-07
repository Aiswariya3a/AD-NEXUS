import type { Metadata } from "next";
import IntelligenceView from "@/features/intelligence/IntelligenceView";

export const metadata: Metadata = { title: "AD Intelligence · AD NEXUS" };

export default function IntelligencePage() {
  return <IntelligenceView />;
}
