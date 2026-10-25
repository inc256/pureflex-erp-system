import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Info,
  XCircle,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { daysUntil, deadlineState, formatDate } from "@/lib/format";
import type { Database } from "@/integrations/supabase/types";

export type Tone = "neutral" | "info" | "warning" | "positive" | "danger";

const TONE_ICON = {
  neutral: Circle,
  info: Info,
  warning: Clock,
  positive: CheckCircle2,
  danger: XCircle,
} as const;

/** Text + icon status label; never colour alone. */
export function StatusBadge({ label, tone = "neutral" }: { label: string; tone?: string | null }) {
  const t = (
    ["neutral", "info", "warning", "positive", "danger"].includes(tone ?? "") ? tone : "neutral"
  ) as Tone;
  const Icon = TONE_ICON[t];
  return (
    <Badge variant={t}>
      <Icon className="size-3" aria-hidden />
      {label}
    </Badge>
  );
}

type Severity = Database["public"]["Enums"]["issue_severity"];
const SEVERITY: Record<Severity, { tone: Tone; label: string }> = {
  low: { tone: "neutral", label: "Low" },
  medium: { tone: "info", label: "Medium" },
  high: { tone: "warning", label: "High" },
  critical: { tone: "danger", label: "Critical" },
};

export function SeverityBadge({ severity }: { severity: Severity }) {
  const s = SEVERITY[severity];
  const Icon = severity === "critical" ? AlertOctagon : AlertTriangle;
  return (
    <Badge variant={s.tone}>
      <Icon className="size-3" aria-hidden />
      {s.label}
    </Badge>
  );
}

type IssueStatus = Database["public"]["Enums"]["issue_status"];
const ISSUE_STATUS: Record<IssueStatus, { tone: Tone; label: string }> = {
  open: { tone: "danger", label: "Open" },
  in_progress: { tone: "info", label: "In progress" },
  resolved: { tone: "positive", label: "Resolved" },
};
export function IssueStatusBadge({ status }: { status: IssueStatus }) {
  const s = ISSUE_STATUS[status];
  return <StatusBadge label={s.label} tone={s.tone} />;
}

export const SEVERITY_OPTIONS = Object.entries(SEVERITY).map(([value, s]) => ({
  value,
  label: s.label,
}));
export const ISSUE_STATUS_OPTIONS = Object.entries(ISSUE_STATUS).map(([value, s]) => ({
  value,
  label: s.label,
}));

/** Deadline with overdue / due-soon indicator text. */
export function DeadlineCell({ deadline, closed }: { deadline: string; closed: boolean }) {
  const state = deadlineState(deadline, closed);
  const days = daysUntil(deadline);
  return (
    <div className="flex flex-col">
      <span className="tabular text-sm">{formatDate(deadline)}</span>
      {state === "overdue" && (
        <span className="flex items-center gap-1 text-xs font-medium text-primary">
          <AlertTriangle className="size-3" aria-hidden /> Overdue by {Math.abs(days)} day
          {Math.abs(days) === 1 ? "" : "s"}
        </span>
      )}
      {state === "due-soon" && (
        <span className="flex items-center gap-1 text-xs font-medium text-warning-foreground">
          <Clock className="size-3" aria-hidden />{" "}
          {days === 0 ? "Due today" : `Due in ${days} day${days === 1 ? "" : "s"}`}
        </span>
      )}
    </div>
  );
}
