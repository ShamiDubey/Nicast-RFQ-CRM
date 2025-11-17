"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  readonly icon?: React.ReactNode;
  readonly error?: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, icon, error, ...props }, ref) => {
    return (
      <div className="relative w-full">
        {icon ? (
          <div className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">
            {icon}
          </div>
        ) : null}
        <input
          type={type}
          className={cn(
            "flex h-[40px] w-full rounded-md",
            "bg-bg-secondary px-3 py-2 text-base",
            "text-foreground placeholder:text-muted",
            "border border-[var(--border)]",
            "transition-all duration-200 ease-out",
            "hover:border-[var(--border-hover)]",
            "focus:border-accent focus:shadow-glow focus:outline-none",
            "disabled:cursor-not-allowed disabled:opacity-40",
            "file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground",
            icon ? "pl-10" : "",
            error ? "border-error/50 focus:border-error focus:shadow-[0_0_20px_rgba(239,68,68,0.15)]" : "",
            className
          )}
          ref={ref}
          {...props}
        />
        {error ? (
          <p className="mt-1.5 text-xs text-error">{error}</p>
        ) : null}
      </div>
    );
  }
);
Input.displayName = "Input";

export { Input };
