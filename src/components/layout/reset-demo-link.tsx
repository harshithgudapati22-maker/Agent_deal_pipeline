"use client";
// The "Reset demo" link in the landing page footer (SPEC 9.2, Section 11).

import { useTransition } from "react";
import { toast } from "sonner";
import { demoReset } from "@/lib/actions/demo";

export function ResetDemoLink() {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      className="font-medium text-ink underline max-md:min-h-11 underline-offset-2 hover:text-mustard-ink disabled:opacity-60"
      onClick={() =>
        start(async () => {
          const result = await demoReset();
          if (result.ok) toast.success(result.message);
        })
      }
    >
      {pending ? "Resetting…" : "Reset demo"}
    </button>
  );
}
