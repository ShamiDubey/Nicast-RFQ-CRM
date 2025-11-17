import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const buttonVariants = cva(
  [
    "inline-flex items-center justify-center gap-2",
    "whitespace-nowrap font-medium",
    "rounded-md text-base",
    "transition-all duration-200 ease-out",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-bg-primary",
    "disabled:pointer-events-none disabled:opacity-40",
    "select-none",
  ].join(" "),
  {
    variants: {
      variant: {
        primary: [
          "bg-accent text-white font-semibold",
          "hover:bg-accent-hover hover:shadow-glow",
          "active:scale-[0.98] active:shadow-none",
          "cursor-pointer",
        ].join(" "),
        secondary: [
          "bg-transparent text-foreground",
          "border border-[var(--border)]",
          "hover:bg-bg-surface hover:border-[var(--border-hover)]",
          "active:scale-[0.98]",
        ].join(" "),
        ghost: [
          "bg-transparent text-secondary",
          "hover:bg-bg-surface hover:text-foreground",
          "active:scale-[0.98]",
        ].join(" "),
        destructive: [
          "bg-error/10 text-error",
          "border border-error/20",
          "hover:bg-error/20 hover:border-error/30",
          "active:scale-[0.98]",
        ].join(" "),
        link: [
          "bg-transparent text-accent underline-offset-4",
          "hover:text-accent-hover hover:underline",
          "p-0 h-auto",
        ].join(" "),
      },
      size: {
        sm: "h-[32px] px-3 text-sm",
        md: "h-[40px] px-5 text-base",
        lg: "h-[48px] px-6 text-md",
        icon: "h-[40px] w-[40px] p-0",
        "icon-sm": "h-[32px] w-[32px] p-0",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  readonly asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
