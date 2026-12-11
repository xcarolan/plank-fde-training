import type { Metadata } from "next";
import { RequestForm } from "@/components/request-form";
import { SiteHeader } from "@/components/site-header";
import { PageView } from "@/components/page-view";
import { PRIORITIES, TEAMS } from "@/lib/requests";

export const metadata: Metadata = { title: "New request" };

export default function NewRequestPage() {
  return (
    <>
      <SiteHeader />
      <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
        <h1 className="text-2xl font-semibold">New request</h1>
        <p className="mt-2 mb-8 text-sm text-muted-foreground">
          Describe what you need and which team should pick it up.
        </p>
        <RequestForm
          teams={TEAMS}
          priorities={PRIORITIES}
          defaultPriority="Normal"
        />
      </main>
      <PageView event="intake_viewed" />
    </>
  );
}
