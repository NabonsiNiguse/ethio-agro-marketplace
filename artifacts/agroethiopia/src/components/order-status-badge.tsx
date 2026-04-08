import { Badge } from "@/components/ui/badge";

export function OrderStatusBadge({ status }: { status: string }) {
  const statusConfig: Record<string, { color: string, label: string }> = {
    pending: { color: "bg-slate-100 text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300", label: "Pending" },
    confirmed: { color: "bg-blue-100 text-blue-800 hover:bg-blue-200 dark:bg-blue-900/30 dark:text-blue-300", label: "Confirmed" },
    assigned: { color: "bg-amber-100 text-amber-800 hover:bg-amber-200 dark:bg-amber-900/30 dark:text-amber-300", label: "Assigned" },
    in_transit: { color: "bg-orange-100 text-orange-800 hover:bg-orange-200 dark:bg-orange-900/30 dark:text-orange-300", label: "In Transit" },
    delivered: { color: "bg-green-100 text-green-800 hover:bg-green-200 dark:bg-green-900/30 dark:text-green-300", label: "Delivered" },
    cancelled: { color: "bg-red-100 text-red-800 hover:bg-red-200 dark:bg-red-900/30 dark:text-red-300", label: "Cancelled" },
  };

  const config = statusConfig[status] || { color: "bg-gray-100 text-gray-800", label: status };

  return (
    <Badge className={`${config.color} border-none`} variant="outline">
      {config.label}
    </Badge>
  );
}
