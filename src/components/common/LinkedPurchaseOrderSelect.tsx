import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type LinkedPurchaseOrderOption = {
  reference: string;
  title: string;
  orderType?: string;
};

const CLEAR_VALUE = "__clear_linked_order__";

export function LinkedPurchaseOrderSelect({
  value,
  orders,
  onChange,
  disabled,
  ariaLabel,
  id,
  className,
}: {
  value: string;
  orders: LinkedPurchaseOrderOption[];
  onChange: (value: string) => void;
  disabled?: boolean | undefined;
  ariaLabel: string;
  id?: string | undefined;
  className?: string | undefined;
}) {
  const selectedOrder = orders.find((order) => order.reference === value);
  const options =
    value && !selectedOrder
      ? [...orders, { reference: value, title: "Unavailable or archived order" }]
      : orders;

  return (
    <Select
      value={value || CLEAR_VALUE}
      onValueChange={(nextValue) => onChange(nextValue === CLEAR_VALUE ? "" : nextValue)}
      disabled={disabled}
    >
      <SelectTrigger
        id={id}
        aria-label={ariaLabel}
        className={`h-10 rounded-lg bg-card text-left transition-colors hover:border-primary/40 focus:ring-2 focus:ring-ring/40 ${className ?? ""}`}
      >
        <SelectValue placeholder="Select an LPO / PO">
          {selectedOrder ? (
            <span className="flex min-w-0 items-center gap-2">
              <span className="truncate font-medium">{selectedOrder.reference}</span>
              <span className="shrink-0 rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
                {selectedOrder.orderType || "LPO"}
              </span>
            </span>
          ) : value ? (
            <span className="truncate">{value} · unavailable</span>
          ) : undefined}
        </SelectValue>
      </SelectTrigger>
      <SelectContent className="max-h-80 rounded-xl border-border/80 p-1.5 shadow-lg">
        <SelectItem value={CLEAR_VALUE} className="rounded-lg py-2.5 text-muted-foreground">
          No linked LPO / PO
        </SelectItem>
        {options.length ? (
          <SelectGroup>
            <SelectLabel className="px-3 py-2 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              Available orders
            </SelectLabel>
            {options.map((order) => (
              <SelectItem
                key={order.reference}
                value={order.reference}
                className="rounded-lg py-2.5 pr-9 focus:bg-primary-soft/70"
              >
                <span className="flex min-w-0 flex-col gap-0.5">
                  <span className="flex items-center gap-2">
                    <span className="font-semibold">{order.reference}</span>
                    <span className="rounded-full bg-primary-soft px-2 py-0.5 text-[10px] font-semibold text-primary">
                      {order.orderType || "LPO"}
                    </span>
                  </span>
                  <span className="max-w-[min(22rem,65vw)] truncate text-xs text-muted-foreground">
                    {order.title}
                  </span>
                </span>
              </SelectItem>
            ))}
          </SelectGroup>
        ) : (
          <SelectItem value="__no_orders__" disabled className="rounded-lg py-2.5">
            No active LPO / PO records
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
