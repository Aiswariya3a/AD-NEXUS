import type { Metadata } from "next";
import AdSpaceView from "@/features/ad-space/AdSpaceView";

export const metadata: Metadata = { title: "AD Space · AD NEXUS" };

export default function SpacePage() {
  return <AdSpaceView />;
}
