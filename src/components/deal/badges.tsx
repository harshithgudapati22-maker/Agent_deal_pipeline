// Stage badge, alert tags, and card colors (SPEC 3.4 and 6.6). Color is never the only signal:
// every colored card also carries a text tag.
import { Check, Flag, Pause, Snowflake, X } from "lucide-react";
import type { AlertType, CardColor, DealStatus } from "@/lib/rules/alerts";
import { ALERT_LABELS, cardColor } from "@/lib/rules/alerts";
import { OPEN_STAGES, STAGE_LABELS, type Stage } from "@/lib/rules/stages";
import { cn } from "@/lib/utils";

/** Cool colors only for stages. */
export const STAGE_COLORS: Record<Stage, { bg: string; text: string }> = {
  new_lead: { bg: "#E3EEF9", text: "#1F4E79" },
  evaluating: { bg: "#D6E6F7", text: "#164C80" },
  offer_sent: { bg: "#D8F0EA", text: "#0F5C4B" },
  negotiating: { bg: "#E1E3F8", text: "#2F3685" },
  under_contract: { bg: "#ECE3F7", text: "#56308A" },
  due_diligence: { bg: "#EFE0F5", text: "#6B2C80" },
  closing: { bg: "#3E2A66", text: "#FFFFFF" },
  closed: { bg: "#DCEFDF", text: "#1E5B2A" },
  dead: { bg: "#ECEAE6", text: "#5F5A52" },
};

/** A visible accent per stage (Closing's text is white, so it uses its dark background). */
export function stageAccent(stage: Stage): string {
  return stage === "closing" ? STAGE_COLORS.closing.bg : STAGE_COLORS[stage].text;
}

export function StageBadge({ stage, dots = true, className }: { stage: Stage; dots?: boolean; className?: string }) {
  const color = STAGE_COLORS[stage];
  const step = OPEN_STAGES.indexOf(stage) + 1;
  return (
    <span
      className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap", className)}
      style={{ backgroundColor: color.bg, color: color.text }}
    >
      {stage === "closed" && <Check className="size-3" aria-hidden />}
      {stage === "dead" && <X className="size-3" aria-hidden />}
      {STAGE_LABELS[stage]}
      {dots && step > 0 && (
        <span className="tracking-[-0.1em]" aria-label={`step ${step} of 7`}>
          {"●".repeat(step)}
          <span className="opacity-40">{"○".repeat(7 - step)}</span>
        </span>
      )}
    </span>
  );
}

const ALERT_STYLE: Record<AlertType, string> = {
  manager_flag: "bg-mustard-tint text-mustard-ink border-mustard-line",
  overdue: "bg-alert-red text-alert-red-ink border-alert-red-line",
  closing_passed: "bg-alert-red text-alert-red-ink border-alert-red-line",
  stale: "bg-alert-slate text-alert-slate-ink border-alert-slate-line border-dashed",
  no_next_step: "bg-alert-slate text-alert-slate-ink border-alert-slate-line border-dashed",
};

export function AlertTag({ type, suffix }: { type: AlertType; suffix?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1 rounded-md border px-1.5 py-px text-xs font-semibold whitespace-nowrap", ALERT_STYLE[type])}>
      {type === "stale" && <Snowflake className="size-3" aria-hidden />}
      {type === "manager_flag" && <Flag className="size-3" aria-hidden />}
      {ALERT_LABELS[type]}
      {suffix && <span className="font-normal">{suffix}</span>}
    </span>
  );
}

/** Plain tags: Due today, Closing this week, On hold, Snoozed. No card color. */
export function InfoTag({ children, icon }: { children: React.ReactNode; icon?: "hold" }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-line bg-white px-1.5 py-px text-xs font-medium whitespace-nowrap text-ink-2">
      {icon === "hold" && <Pause className="size-3" aria-hidden />}
      {children}
    </span>
  );
}

/** Every alert and tag for a deal. `skip` leaves out one alert (e.g. the row's own group). */
export function DealTags({
  status,
  onHold,
  snoozed,
  skip,
}: {
  status: DealStatus;
  onHold: boolean;
  snoozed?: boolean;
  skip?: AlertType;
}) {
  return (
    <span className="flex flex-wrap items-center gap-1">
      {status.alerts.filter((a) => a !== skip).map((a) => (
        <AlertTag key={a} type={a} />
      ))}
      {status.dueToday && <InfoTag>Due today</InfoTag>}
      {status.closingThisWeek && <InfoTag>Closing this week</InfoTag>}
      {onHold && <InfoTag icon="hold">On hold</InfoTag>}
      {snoozed && <InfoTag>Snoozed</InfoTag>}
    </span>
  );
}

const CARD_STYLE: Record<CardColor, string> = {
  white: "bg-white border-line",
  red: "bg-alert-red border-alert-red-line",
  slate: "bg-alert-slate border-alert-slate-line border-dashed",
  mustard: "bg-mustard-tint border-mustard-line",
};

/** Background and border for a card or row, from the worst shown alert. */
export function cardClasses(status: DealStatus): string {
  return CARD_STYLE[cardColor(status.worst)];
}

/** Initial circle (D, A, P). The manager's circle is mustard-tinted. */
export function AgentInitial({ name, manager, className }: { name: string; manager?: boolean; className?: string }) {
  return (
    <span
      title={name}
      className={cn(
        "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
        manager ? "bg-mustard-tint text-mustard-ink ring-1 ring-mustard-line" : "bg-[#E8E3D8] text-ink",
        className,
      )}
    >
      {name.charAt(0)}
    </span>
  );
}
