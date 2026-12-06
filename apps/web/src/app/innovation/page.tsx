import type { Metadata } from "next";
import InnovationView from "@/features/innovation/InnovationView";

export const metadata: Metadata = { title: "AD Innovation · AD NEXUS" };

export default function InnovationPage() {
  return <InnovationView />;
}
