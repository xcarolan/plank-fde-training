import type { Metadata } from "next";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { config } from "@/lib/config";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Settings</h1>
      <Card className="mt-8 max-w-xl">
        <CardHeader>
          <CardTitle>Deployment</CardTitle>
          <CardDescription>Where this deployment is running.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Environment</span>
            <Badge>{config.environment}</Badge>
          </div>
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Commit</span>
            <code className="font-mono">{config.commit}</code>
          </div>
        </CardContent>
      </Card>
    </>
  );
}
