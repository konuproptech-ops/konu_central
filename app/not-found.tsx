import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-surface-subtle flex items-center justify-center p-6">
      <div className="panel max-w-md w-full p-8 text-center space-y-4">
        <p className="text-xs font-mono uppercase tracking-wider text-text-tertiary">404 · Page Not Found</p>
        <h1 className="text-xl font-semibold text-text-primary">This page could not be found</h1>
        <p className="text-sm text-text-secondary">
          The page you requested does not exist or moved. Return to the KONU CEO 360° Executive Overview.
        </p>
        <div className="pt-2">
          <Link
            href="/overview"
            className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-brand text-white text-sm font-medium hover:bg-brand-mid transition-colors"
          >
            Go to Executive Overview
          </Link>
        </div>
      </div>
    </div>
  );
}
