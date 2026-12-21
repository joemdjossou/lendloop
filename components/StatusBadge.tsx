const styles: Record<string, string> = {
  requested: "bg-amber-50 text-amber-700",
  approved: "bg-brand-50 text-brand-700",
  declined: "bg-stone-100 text-stone-600",
  cancelled: "bg-stone-100 text-stone-500",
  returned: "bg-sky-50 text-sky-700",
  overdue: "bg-red-50 text-red-700",
};

const labels: Record<string, string> = { approved: "on loan" };

export default function StatusBadge({ status, overdue }: { status: string; overdue?: boolean }) {
  const key = overdue ? "overdue" : status;
  return <span className={`chip ${styles[key] ?? "bg-stone-100"}`}>{overdue ? "overdue" : labels[status] ?? status}</span>;
}
