import { Badge, Tooltip } from "@mantine/core";
import { CheckCircle, Clock, RefreshCw01, Truck01 } from "@untitledui/icons";
import type { PddOrderStatus } from "@/types/pdd-order";

const STATUS_META: Record<
  PddOrderStatus,
  {
    color: string;
    label: string;
    icon: typeof Clock;
  }
> = {
  to_ship: { color: "yellow", label: "To Ship", icon: Clock },
  shipped: { color: "blue", label: "Shipped", icon: Truck01 },
  delivered: { color: "green", label: "Delivered", icon: CheckCircle },
  refund: { color: "red", label: "Cancelled", icon: RefreshCw01 },
};

export function OrderStatusBadge({
  status,
  label,
  size = "sm",
  className,
}: {
  status: PddOrderStatus;
  label?: string;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const meta = STATUS_META[status];
  const Icon = meta.icon;
  const displayLabel = label ?? meta.label;

  return (
    <Tooltip label={displayLabel} openDelay={200}>
      <Badge
        variant="light"
        color={meta.color}
        size={size}
        leftSection={<Icon size={12} />}
        className={className}
      >
        {displayLabel}
      </Badge>
    </Tooltip>
  );
}
