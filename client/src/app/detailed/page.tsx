import type { Metadata } from "next";
import DetailedData from "../../features/DetailedData/DetailedData";

export const metadata: Metadata = { title: "Platform details" };

export default function DetailedPage() {
  return <DetailedData />;
}
