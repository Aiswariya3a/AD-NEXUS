import type { Metadata } from "next";
import PulseView from "@/features/pulse/PulseView";

export const metadata: Metadata = { title: "AD Pulse · AD NEXUS" };

export default function PulsePage() {
  return <PulseView />;
}
