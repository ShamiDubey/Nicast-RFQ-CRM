"use client";

import * as React from "react";

export default function RootError({
  error,
  reset,
}: {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}) {
  React.useEffect(() => {
    console.error("[Root Error]", error);
  }, [error]);

  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0a0a0f] text-[#f0f0f5] antialiased">
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="text-center max-w-md">
            {/* Icon */}
            <div className="flex h-16 w-16 mx-auto items-center justify-center rounded-2xl bg-[rgba(239,68,68,0.1)] mb-6">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="32"
                height="32"
                viewBox="0 0 24 24"
                fill="none"
                stroke="#ef4444"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4" />
                <path d="M12 17h.01" />
              </svg>
            </div>

            <h1
              style={{ fontFamily: "'Plus Jakarta Sans', sans-serif" }}
              className="text-2xl font-bold mb-2"
            >
              Application Error
            </h1>

            <p className="text-sm text-[#a0a0b8] mb-2">
              A critical error occurred. The application could not recover automatically.
            </p>

            {error.digest ? (
              <p className="text-xs font-mono text-[#6b6b82] mb-8">
                Error ID: {error.digest}
              </p>
            ) : (
              <p className="text-xs text-[#6b6b82] mb-8">
                {error.message || "Please try refreshing the page."}
              </p>
            )}

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={reset}
                className="inline-flex items-center justify-center gap-2 rounded-md bg-[#6366f1] px-5 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:bg-[#818cf8] active:scale-[0.98]"
              >
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
                  <path d="M21 3v5h-5" />
                  <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
                  <path d="M3 21v-5h5" />
                </svg>
                Try Again
              </button>
              <button
                type="button"
                onClick={() => window.location.href = "/"}
                className="inline-flex items-center justify-center gap-2 rounded-md border border-[rgba(255,255,255,0.06)] px-5 py-2.5 text-sm font-medium text-[#f0f0f5] transition-all duration-200 hover:bg-[rgba(255,255,255,0.04)] active:scale-[0.98]"
              >
                Go Home
              </button>
            </div>

            <p className="mt-8 text-xs text-[#6b6b82]">
              Nicast RFQ-CRM
            </p>
          </div>
        </div>
      </body>
    </html>
  );
}
