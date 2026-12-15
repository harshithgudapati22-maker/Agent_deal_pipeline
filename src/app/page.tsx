// Landing page (SPEC 9.2): the role picker. No passwords.
import { Briefcase, ChevronRight, UserRound } from "lucide-react";
import { ResetDemoLink } from "@/components/layout/reset-demo-link";
import { login } from "@/lib/actions/session";

export const dynamic = "force-dynamic";

function PickButton({ userId, label, hint }: { userId: string; label: string; hint?: string }) {
  return (
    <form action={login.bind(null, userId)}>
      <button
        type="submit"
        className="flex min-h-12 w-full items-center justify-between rounded-lg border border-line-strong bg-white px-4 py-3 text-left font-semibold text-ink hover:border-mustard hover:bg-mustard-tint focus-visible:outline-2 focus-visible:outline-mustard"
      >
        <span>
          {label}
          {hint && <span className="block text-sm font-normal text-ink-2">{hint}</span>}
        </span>
        <ChevronRight className="size-4 text-ink-2" aria-hidden />
      </button>
    </form>
  );
}

export default function LandingPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-3xl flex-col px-5 py-12 md:py-20">
      <div className="mb-10">
        <h1 className="text-4xl font-bold text-ink">
          <span className="rounded-md bg-charcoal px-3 py-1 text-mustard-logo">Closer</span>
        </h1>
        <p className="mt-5 max-w-xl text-lg text-ink-2">
          Keeps every deal moving, and lets the manager see the pipeline without a status meeting.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section className="rounded-xl border border-line bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <Briefcase className="size-5 text-mustard" aria-hidden />
            <h2 className="text-lg font-semibold">Agent</h2>
          </div>
          <p className="mb-4 text-sm text-ink-2">Your Daily Brief, Action Queue, and deals.</p>
          <div className="space-y-3">
            <PickButton userId="daniel" label="Daniel" />
            <PickButton userId="alex" label="Alex (test agent)" hint="No deals yet. Use him to try reassigning." />
          </div>
        </section>

        <section className="rounded-xl border border-line bg-white p-5">
          <div className="mb-4 flex items-center gap-2">
            <UserRound className="size-5 text-mustard" aria-hidden />
            <h2 className="text-lg font-semibold">Manager</h2>
          </div>
          <p className="mb-4 text-sm text-ink-2">Team Overview, Day-End Report, and every deal.</p>
          <PickButton userId="priya" label="Priya" />
        </section>
      </div>

      <footer className="mt-auto pt-12 text-sm text-ink-2">
        Demo app. All data is synthetic. · <ResetDemoLink />
      </footer>
    </main>
  );
}
