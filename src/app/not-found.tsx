import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-1 items-center justify-center bg-slate-50 px-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center shadow-sm">
        <p className="text-sm font-semibold text-indigo-600">404</p>
        <h1 className="mt-1 text-lg font-bold tracking-tight text-slate-900">Page not found</h1>
        <p className="mt-1 text-sm text-slate-500">This page or rule doesn&apos;t exist, or it was deleted in the CRM.</p>
        <Link
          href="/"
          className="mt-5 inline-flex h-10 items-center rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white hover:bg-indigo-500"
        >
          Back to Distribution Rules
        </Link>
      </div>
    </div>
  );
}
