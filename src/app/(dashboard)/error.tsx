"use client";

import * as React from "react";
import { AlertTriangle, RotateCcw, Home } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default function DashboardError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  React.useEffect(() => {
    // Log the error for observability (could integrate with Sentry, etc.)
    console.error("[Dashboard Error]", error);
  }, [error]);

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <Card className="max-w-md w-full">
        <CardContent className="p-8 text-center">
          <div className="flex h-14 w-14 mx-auto items-center justify-center rounded-full bg-error/10 mb-4">
            <AlertTriangle className="h-7 w-7 text-error" />
          </div>

          <h2 className="font-display text-xl font-bold text-foreground mb-2">
            Something went wrong
          </h2>

          <p className="text-sm text-secondary mb-1">
            An unexpected error occurred while loading this page.
          </p>

          {error.digest ? (
            <p className="text-xs font-mono text-muted mb-6">
              Error ID: {error.digest}
            </p>
          ) : (
            <p className="text-xs text-muted mb-6">
              {error.message || "Please try again or contact support if the issue persists."}
            </p>
          )}

          <div className="flex items-center justify-center gap-3">
            <Button
              variant="primary"
              size="sm"
              onClick={reset}
              className="gap-1.5"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Try Again
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => window.location.href = "/dashboard"}
              className="gap-1.5"
            >
              <Home className="h-3.5 w-3.5" />
              Go to Dashboard
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
