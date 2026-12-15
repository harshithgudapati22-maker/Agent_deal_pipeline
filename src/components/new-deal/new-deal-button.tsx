"use client";
// The floating New Deal button and popup (SPEC 9.1 and 9.7).
import { zodResolver } from "@hookform/resolvers/zod";
import { Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { checkDuplicate, createDeal } from "@/lib/actions/create";
import { addDaysET } from "@/lib/rules/time";
import { cn } from "@/lib/utils";
import { newDealSchema, type NewDealInput } from "@/lib/validation";
import { AssignSection, DetailsSection, PropertySection, SellerSection, StepSection } from "./new-deal-form";

const STATE_KEY = "closer.newdeal.state";

type Props = {
  role: "agent" | "manager";
  today: string;
  agents: { id: string; name: string }[];
  leadSources: string[];
  basePath: string;
};

function lastState(): string {
  try {
    return window.localStorage.getItem(STATE_KEY) ?? "TX";
  } catch {
    return "TX";
  }
}

function blankDeal(today: string): NewDealInput {
  return {
    assignTo: "",
    address: "",
    city: "",
    state: "TX",
    zip: "",
    propertyType: "Single Family",
    sellerName: "",
    sellerPhone: "",
    sellerEmail: "",
    leadSource: "",
    nextStepText: "Call seller to introduce and qualify",
    nextStepDue: addDaysET(today, 1),
    beds: "",
    baths: "",
    sqft: "",
    yearBuilt: "",
    lotSqft: "",
    listPrice: "",
    arvEstimate: "",
    repairEstimate: "",
    rentEstimateMonthly: "",
  };
}

/** Warn as soon as the address and zip point at a deal that's already open. */
function useDuplicateWarning(address: string, zip: string) {
  const [dup, setDup] = useState<{ found: boolean; dealId: string | null }>({ found: false, dealId: null });
  useEffect(() => {
    if (!address?.trim() || !/^\d{5}$/.test(zip ?? "")) {
      const reset = setTimeout(() => setDup({ found: false, dealId: null }), 0);
      return () => clearTimeout(reset);
    }
    const timer = setTimeout(async () => setDup(await checkDuplicate(address, zip)), 400);
    return () => clearTimeout(timer);
  }, [address, zip]);
  return dup;
}

export function NewDealButton({ role, today, agents, leadSources, basePath }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [pending, start] = useTransition();
  // The manager must pick an agent; agents always create for themselves.
  const [schema] = useState(() =>
    role === "manager"
      ? newDealSchema.superRefine((v, ctx) => {
          if (!v.assignTo) ctx.addIssue({ code: "custom", path: ["assignTo"], message: "Pick who this deal is assigned to." });
        })
      : newDealSchema,
  );
  const form = useForm<NewDealInput>({
    resolver: zodResolver(schema as never) as never,
    defaultValues: blankDeal(today),
    mode: "onTouched",
  });
  const [address, zip] = useWatch({ control: form.control, name: ["address", "zip"] });
  const dup = useDuplicateWarning(address, zip);

  function openForm() {
    form.reset({ ...blankDeal(today), state: lastState() });
    setOpen(true);
  }

  function requestClose() {
    if (form.formState.isDirty) setConfirmDiscard(true);
    else setOpen(false);
  }

  const save = form.handleSubmit(
    () =>
      start(async () => {
        const values = { ...form.getValues(), confirmDuplicate: dup.found };
        const result = await createDeal(values);
        if (!result.ok) {
          form.setError("root", { message: result.error });
          return;
        }
        try {
          window.localStorage.setItem(STATE_KEY, values.state);
        } catch {
          // Storage blocked: next time the state defaults to TX.
        }
        setOpen(false);
        const id = result.dealId!;
        router.push(`${basePath}?new=${id}`, { scroll: false });
        toast.success("Deal created", { action: { label: "Open", onClick: () => router.push(`/deals/${id}`) } });
      }),
  ); // Save is always clickable; on errors React Hook Form focuses the first one.

  return (
    <>
      <button
        type="button"
        onClick={openForm}
        aria-label="New deal"
        className={cn(
          "fixed right-5 bottom-20 z-30 flex items-center gap-2 rounded-full bg-mustard font-semibold text-ink shadow-lg hover:brightness-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink md:right-8 md:bottom-8",
          "size-14 justify-center md:h-12 md:w-auto md:px-5",
        )}
      >
        <Plus className="size-6 md:size-5" aria-hidden />
        <span className="hidden md:inline">New Deal</span>
      </button>

      <Dialog open={open} onOpenChange={(o) => (o ? setOpen(true) : requestClose())}>
        <DialogContent
          className="flex max-h-[85vh] flex-col gap-0 p-0 sm:max-w-[560px] max-md:h-[calc(100dvh-1.5rem)] max-md:max-h-none max-md:max-w-[calc(100%-1rem)]"
          onInteractOutside={(e) => {
            e.preventDefault();
            requestClose();
          }}
        >
          <DialogHeader className="border-b border-line px-5 py-4 text-left">
            <DialogTitle className="text-lg">New deal</DialogTitle>
            <DialogDescription>Starts in New Lead.</DialogDescription>
          </DialogHeader>
          <form id="new-deal" onSubmit={save} noValidate className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            {role === "manager" && <AssignSection form={form} agents={agents} />}
            <PropertySection form={form} />
            {dup.found && (
              <p role="status" className="rounded-lg border border-mustard-line bg-mustard-tint px-3 py-2 text-sm text-mustard-ink">
                This address already has a deal.{" "}
                {dup.dealId ? (
                  <a className="font-semibold underline" href={`/deals/${dup.dealId}`}>
                    Open it instead?
                  </a>
                ) : (
                  "It belongs to another agent."
                )}{" "}
                Saving will create a second deal.
              </p>
            )}
            <SellerSection form={form} leadSources={leadSources} />
            <StepSection form={form} today={today} />
            <DetailsSection form={form} />
            {form.formState.errors.root && (
              <p role="alert" className="rounded-md bg-alert-red px-3 py-2 text-sm text-alert-red-ink">
                {form.formState.errors.root.message}
              </p>
            )}
          </form>
          <DialogFooter className="m-0 flex-row justify-end gap-2 border-t border-line px-5 py-3">
            <Button type="button" variant="outline" className="h-10" onClick={requestClose}>
              Cancel
            </Button>
            <Button type="submit" form="new-deal" className="h-10" disabled={pending}>
              {pending ? "Saving…" : "Save deal"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Discard this deal?</DialogTitle>
            <DialogDescription>What you typed will be lost.</DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-row justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmDiscard(false);
                setOpen(false);
              }}
            >
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
