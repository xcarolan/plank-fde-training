import { Badge } from "@/components/ui/badge";
import type { WorkRequest } from "@/lib/request-model";

const priorityClass: Record<WorkRequest["priority"], string> = {
  Low: "",
  Normal: "",
  High: "border-transparent bg-destructive/10 text-destructive",
};

export function PriorityBadge({
  priority,
}: {
  priority: WorkRequest["priority"];
}) {
  return (
    <Badge
      variant={priority === "Normal" ? "secondary" : "outline"}
      className={priorityClass[priority]}
    >
      {priority}
    </Badge>
  );
}

const statusVariant = {
  Open: "default",
  "In Progress": "secondary",
  Done: "outline",
} as const;

export function StatusBadge({ status }: { status: WorkRequest["status"] }) {
  return <Badge variant={statusVariant[status]}>{status}</Badge>;
}
