import type { Metadata } from "next";

export const metadata: Metadata = { title: "Admin" };

export default function AdminOverviewPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Overview</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Request counts and the latest requests will appear here.
      </p>
    </>
  );
}
