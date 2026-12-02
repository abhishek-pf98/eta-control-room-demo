import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { Chat } from "./chat";

export const metadata: Metadata = { title: "Ask" };

export default function AskPage() {
  return (
    <>
      <PageHeader title="Ask your pipeline" subtitle="Plain-English questions about the deals you've received." />
      <Card source="cims">
        <Chat />
      </Card>
    </>
  );
}
