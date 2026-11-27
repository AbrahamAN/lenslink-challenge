import type { DisplayStatus } from "../../shared/lifecycle";

const styles: Record<DisplayStatus, string> = {
  upcoming: "bg-indigo-100 text-indigo-900",
  completed: "bg-green-100 text-green-900",
  cancelled: "bg-slate-200 text-slate-700",
  declined: "bg-red-100 text-red-900",
};

export function StatusBadge({ status }: { status: DisplayStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium capitalize ${styles[status]}`}>{status}</span>;
}
