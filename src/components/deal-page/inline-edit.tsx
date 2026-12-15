"use client";
// One editable value with a pencil (SPEC 9.6): click to edit inline, then Save or Cancel.
// Every save writes history with the old and new value.
import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { editDealField } from "@/lib/actions/deals";
import type { EditableField } from "@/lib/validation";

export function InlineEdit({
  dealId,
  field,
  label,
  display,
  raw,
  kind,
  estimate,
  canEdit,
  href,
}: {
  dealId: string;
  field: EditableField;
  label: string;
  display: string;
  raw: string;
  kind: "money" | "date" | "text" | "tel" | "email";
  estimate?: boolean;
  canEdit: boolean;
  href?: string; // tappable phone or email link
}) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(raw);
  const [pending, start] = useTransition();

  function save() {
    start(async () => {
      const result = await editDealField(dealId, { field, value });
      if (result.ok) {
        toast.success(result.message);
        setEditing(false);
      } else toast.error(result.error);
    });
  }

  if (editing) {
    return (
      <div className="space-y-2 py-1.5">
        <label className="text-sm text-ink-2" htmlFor={`edit-${field}`}>
          {label}
          {estimate && " (est.)"}
        </label>
        <Input
          id={`edit-${field}`}
          autoFocus
          type={kind === "date" ? "date" : kind === "email" ? "email" : kind === "tel" ? "tel" : "text"}
          inputMode={kind === "money" ? "numeric" : undefined}
          value={value}
          onChange={(e) => setValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") save();
            if (e.key === "Escape") setEditing(false);
          }}
          className="h-10 bg-white"
        />
        <div className="flex gap-2">
          <Button className="h-9" disabled={pending} onClick={save}>
            Save
          </Button>
          <Button variant="outline" className="h-9" onClick={() => {
              setValue(raw);
              setEditing(false);
            }}>
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-10 items-center justify-between gap-2 py-1">
      <span className="text-ink-2">
        {label}
        {estimate && <span className="ml-1 rounded bg-secondary px-1 text-xs">est.</span>}
      </span>
      <span className="flex items-center gap-1 text-right">
        {href && display !== "—" ? (
          <a href={href} className="font-semibold text-ink underline underline-offset-2">
            {display}
          </a>
        ) : (
          <span className="font-semibold text-ink">{display}</span>
        )}
        {canEdit && (
          <button
            type="button"
            aria-label={`Edit ${label}`}
            onClick={() => {
              setValue(raw);
              setEditing(true);
            }}
            className="flex size-9 items-center justify-center rounded-md text-ink-2 hover:bg-secondary hover:text-ink"
          >
            <Pencil className="size-3.5" />
          </button>
        )}
      </span>
    </div>
  );
}
