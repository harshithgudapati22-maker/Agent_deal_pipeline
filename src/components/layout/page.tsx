// Page frame and header (SPEC 9.1). Reading pages 900px, Deal page and Team Overview 1100px,
// board and list pages full width. The header leaves room on the right for the Demo bubble.
import { cn } from "@/lib/utils";

const WIDTHS = {
  reading: "max-w-[900px]",
  wide: "max-w-[1100px]",
  full: "max-w-none",
};

export function PageFrame({
  width,
  children,
  className,
}: {
  width: keyof typeof WIDTHS;
  children: React.ReactNode;
  className?: string;
}) {
  return <div className={cn("mx-auto w-full px-4 py-5 md:px-8 md:py-7", WIDTHS[width], className)}>{children}</div>;
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: React.ReactNode;
  actions?: React.ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-end justify-between gap-3 md:pr-44">
      <div className="min-w-0">
        <h1 className="text-[28px] font-bold leading-tight text-ink md:text-[30px]">{title}</h1>
        {subtitle && <p className="mt-1 text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}

export function Section({
  title,
  action,
  children,
  className,
}: {
  title: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={cn("mb-8", className)}>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h2 className="text-[17px] font-semibold text-ink">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("rounded-xl border border-line bg-white", className)}>{children}</div>;
}

export function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-line bg-white/60 px-4 py-4 text-ink-2">{children}</p>;
}
