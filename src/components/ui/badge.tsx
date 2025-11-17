import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  [
    "inline-flex items-center gap-1",
    "rounded-md px-2 py-0.5",
    "text-xs font-medium",
    "border",
    "transition-colors duration-200 ease-out",
    "select-none whitespace-nowrap",
  ].join(" "),
  {
    variants: {
      variant: {
        green: "bg-success/10 text-success border-success/20",
        yellow: "bg-warning/10 text-warning border-warning/20",
        red: "bg-error/10 text-error border-error/20",
        blue: "bg-info/10 text-info border-info/20",
        purple: "bg-accent/10 text-accent border-accent/20",
        gray: "bg-faint/50 text-secondary border-[var(--border)]",
      },
      size: {
        sm: "text-2xs px-1.5 py-px",
        md: "text-xs px-2 py-0.5",
        lg: "text-sm px-3 py-1",
      },
    },
    defaultVariants: {
      variant: "gray",
      size: "md",
    },
  }
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {
  readonly dot?: boolean;
}

const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant, size, dot = false, ...props }, ref) => (
    <span
      ref={ref}
      className={cn(badgeVariants({ variant, size, className }))}
      {...props}
    >
      {dot ? (
        <span
          className={cn(
            "inline-block h-1.5 w-1.5 rounded-full",
            variant === "green" && "bg-success",
            variant === "yellow" && "bg-warning",
            variant === "red" && "bg-error",
            variant === "blue" && "bg-info",
            variant === "purple" && "bg-accent",
            variant === "gray" && "bg-muted"
          )}
        />
      ) : null}
      {props.children}
    </span>
  )
);
Badge.displayName = "Badge";

export { Badge, badgeVariants };
