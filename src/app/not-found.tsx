import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-bg-primary px-4">
      <div className="text-center max-w-md">
        {/* Large 404 */}
        <div className="relative mb-6">
          <p className="font-display text-[120px] font-bold leading-none text-faint/40 select-none">
            404
          </p>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/10 shadow-glow">
              <span className="font-display text-2xl font-bold text-accent">N</span>
            </div>
          </div>
        </div>

        <h1 className="font-display text-2xl font-bold text-foreground mb-2">
          Page not found
        </h1>

        <p className="text-sm text-secondary mb-8 leading-relaxed">
          The page you are looking for does not exist or has been moved.
          Check the URL or head back to the dashboard.
        </p>

        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-5 py-2.5 text-sm font-medium text-white transition-all duration-200 hover:bg-accent-hover hover:shadow-glow active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="shrink-0"
          >
            <path d="m12 19-7-7 7-7" />
            <path d="M19 12H5" />
          </svg>
          Back to Dashboard
        </Link>

        <p className="mt-6 text-xs text-muted">
          Nicast RFQ-CRM
        </p>
      </div>
    </div>
  );
}
