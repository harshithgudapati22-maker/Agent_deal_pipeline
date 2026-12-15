"use client";
// Pieces every action popup shares: the popup frame, a labeled field, and the
// React Hook Form + Zod hook that calls a server action.
import { zodResolver } from "@hookform/resolvers/zod";
import { useTransition } from "react";
import { useForm, type DefaultValues, type FieldValues } from "react-hook-form";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import type { ActionResult } from "@/lib/actions/run";
import { cn } from "@/lib/utils";

/**
 * A form wired to a Zod schema. The raw field values (strings) go to the server action,
 * which checks them again with the same schema.
 */
export function useActionForm<T extends FieldValues>(
  schema: z.ZodType<unknown, T>,
  defaultValues: DefaultValues<T>,
  submit: (values: T) => Promise<ActionResult>,
  onSuccess: (result: ActionResult & { ok: true }) => void,
) {
  const form = useForm<T>({
    // The schema's output type differs from its string inputs; the server re-parses the raw values.
    resolver: zodResolver(schema as never) as never,
    defaultValues,
    mode: "onTouched",
  });
  const [pending, start] = useTransition();

  const onSubmit = form.handleSubmit(() =>
    start(async () => {
      const result = await submit(form.getValues());
      if (result.ok) {
        toast.success(result.message);
        onSuccess(result);
      } else {
        form.setError("root", { message: result.error });
      }
    }),
  );

  return { form, onSubmit, pending };
}

export function ActionDialog({
  open,
  onOpenChange,
  title,
  description,
  formId,
  onSubmit,
  submitLabel = "Save",
  pending,
  error,
  children,
  footerExtra,
  wide,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: React.ReactNode;
  formId: string;
  onSubmit: (e?: React.BaseSyntheticEvent) => void;
  submitLabel?: string;
  pending: boolean;
  error?: string;
  children: React.ReactNode;
  footerExtra?: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn(
          "flex max-h-[85vh] flex-col gap-0 p-0",
          "max-md:h-[calc(100dvh-1.5rem)] max-md:max-h-none max-md:max-w-[calc(100%-1rem)]",
          wide ? "sm:max-w-[560px]" : "sm:max-w-[460px]",
        )}
      >
        <DialogHeader className="border-b border-line px-5 py-4 text-left">
          <DialogTitle className="text-lg">{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <form id={formId} onSubmit={onSubmit} noValidate className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {children}
          {error && (
            <p role="alert" className="rounded-md bg-alert-red px-3 py-2 text-sm text-alert-red-ink">
              {error}
            </p>
          )}
        </form>
        <DialogFooter className="m-0 flex-row justify-end gap-2 border-t border-line px-5 py-3">
          {footerExtra}
          <Button type="button" variant="outline" className="h-10" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="submit" form={formId} className="h-10" disabled={pending}>
            {pending ? "Saving…" : submitLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function Field({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={htmlFor} className="text-sm font-semibold text-ink">
        {label}
      </Label>
      {children}
      {hint && !error && <p className="text-xs text-ink-2">{hint}</p>}
      {error && (
        <p role="alert" className="text-sm text-alert-red-ink">
          {error}
        </p>
      )}
    </div>
  );
}

/** A plain native select, styled like the inputs. Works well on phones. */
export function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-10 w-full rounded-lg border border-input bg-white px-3 text-[15px] text-ink outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive",
        className,
      )}
      {...props}
    />
  );
}

export const inputClass = "h-10 bg-white text-[15px]";
