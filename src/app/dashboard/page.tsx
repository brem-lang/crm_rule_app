import type { Metadata } from "next";
import { Suspense } from "react";
import { APP_NAME } from "@/config/site";
import { requireUser } from "@/lib/auth/session";
import { signOut } from "../login/actions";

export const metadata: Metadata = {
  title: `Dashboard · ${APP_NAME}`,
};

export default function DashboardPage() {
  return (
    <div className="flex min-h-dvh flex-1 flex-col bg-slate-50">
      <header className="flex items-center justify-between bg-slate-900 px-6 py-4 text-white">
        <span className="font-bold tracking-tight">{APP_NAME}</span>
        <form action={signOut}>
          <button
            type="submit"
            className="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-300 transition hover:bg-white/10 hover:text-white"
          >
            Sign out
          </button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-3xl px-6 py-10">
        <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
          <Welcome />
        </Suspense>
      </main>
    </div>
  );
}

async function Welcome() {
  const user = await requireUser();
  return (
    <>
      <h1 className="text-2xl font-bold tracking-tight text-slate-900">Dashboard</h1>
      <p className="mt-2 text-slate-600">
        Signed in as <span className="font-medium text-slate-900">{user.username}</span>.
        Distribution rules will live here.
      </p>
    </>
  );
}
