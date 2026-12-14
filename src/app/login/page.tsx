import type { Metadata } from "next";
import { APP_NAME } from "@/config/site";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: `Sign in · ${APP_NAME}`,
};

export default function LoginPage() {
  return (
    <div className="flex min-h-dvh flex-1 justify-center bg-slate-50 sm:items-center sm:bg-slate-100 sm:p-8">
      <main className="flex min-h-dvh w-full max-w-md flex-col bg-slate-50 sm:min-h-0 sm:overflow-hidden sm:rounded-3xl sm:shadow-xl sm:shadow-slate-900/10">
        <header className="rounded-b-3xl bg-slate-900 px-6 pb-11 pt-18 text-white sm:pt-12">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-indigo-500">
              <RouteIcon className="size-6 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight">{APP_NAME}</span>
          </div>
          <h1 className="mt-6 text-3xl font-extrabold tracking-tight">
            Welcome back
          </h1>
          <p className="mt-3 text-base text-slate-400">
            Sign in to manage distribution rules.
          </p>
        </header>

        <section className="px-6 pt-8">
          <LoginForm />
        </section>

        <footer className="mt-auto px-6 pb-10 pt-16 text-center text-[13px] sm:pt-12 sm:pb-8 leading-relaxed text-slate-500">
          <p className="flex items-center justify-center gap-1.5">
            <ShieldIcon className="size-4 shrink-0" />
            Access is restricted to approved staff and IPs.
          </p>
          <p>Need an account? Ask your administrator.</p>
        </footer>
      </main>
    </div>
  );
}

function RouteIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <circle cx="7" cy="6" r="2.5" />
      <path d="M7 8.5v4a4 4 0 0 0 4 4h3.5" />
      <circle cx="17" cy="16.5" r="2.5" />
    </svg>
  );
}

function ShieldIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M12 3 5 6v5c0 4.5 3 8.5 7 10 4-1.5 7-5.5 7-10V6l-7-3Z" />
    </svg>
  );
}
