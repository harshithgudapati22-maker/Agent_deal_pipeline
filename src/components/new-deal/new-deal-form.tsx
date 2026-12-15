"use client";
// The New Deal form fields (SPEC 9.7), grouped in the spec's sections.
import type { UseFormReturn } from "react-hook-form";
import { Field, inputClass, NativeSelect } from "@/components/deal/actions/form-bits";
import { Input } from "@/components/ui/input";
import type { NewDealInput } from "@/lib/validation";

export const PROPERTY_TYPES = ["Single Family", "Townhouse", "Duplex", "Condo", "Multi-family"];

export const US_STATES = [
  "AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "DC", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA",
  "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR",
  "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY",
];

type Form = UseFormReturn<NewDealInput>;

function err(form: Form, name: keyof NewDealInput): string | undefined {
  return form.formState.errors[name]?.message as string | undefined;
}

function Heading({ children }: { children: React.ReactNode }) {
  return <h3 className="pt-1 text-[15px] font-semibold text-ink">{children}</h3>;
}

export function AssignSection({ form, agents }: { form: Form; agents: { id: string; name: string }[] }) {
  return (
    <Field label="Assign to" htmlFor="nd-assign" error={err(form, "assignTo")}>
      <NativeSelect id="nd-assign" defaultValue="" {...form.register("assignTo")}>
        <option value="" disabled>
          Pick an agent
        </option>
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </NativeSelect>
    </Field>
  );
}

export function PropertySection({ form }: { form: Form }) {
  return (
    <section className="space-y-3">
      <Heading>Property</Heading>
      <Field label="Address" htmlFor="nd-address" error={err(form, "address")}>
        <Input id="nd-address" className={inputClass} autoComplete="off" {...form.register("address")} />
      </Field>
      <div className="grid grid-cols-[1fr_90px_100px] gap-2">
        <Field label="City" htmlFor="nd-city" error={err(form, "city")}>
          <Input id="nd-city" className={inputClass} {...form.register("city")} />
        </Field>
        <Field label="State" htmlFor="nd-state" error={err(form, "state")}>
          <NativeSelect id="nd-state" {...form.register("state")}>
            {US_STATES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </Field>
        <Field label="Zip" htmlFor="nd-zip" error={err(form, "zip")}>
          <Input id="nd-zip" className={inputClass} inputMode="numeric" maxLength={5} {...form.register("zip")} />
        </Field>
      </div>
      <Field label="Property type" htmlFor="nd-type" error={err(form, "propertyType")}>
        <NativeSelect id="nd-type" {...form.register("propertyType")}>
          {PROPERTY_TYPES.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </NativeSelect>
      </Field>
    </section>
  );
}

export function SellerSection({ form, leadSources }: { form: Form; leadSources: string[] }) {
  return (
    <section className="space-y-3">
      <Heading>Seller</Heading>
      <Field label="Name" htmlFor="nd-seller" error={err(form, "sellerName")}>
        <Input id="nd-seller" className={inputClass} {...form.register("sellerName")} />
      </Field>
      <div className="grid gap-2 sm:grid-cols-2">
        <Field label="Phone" htmlFor="nd-phone" error={err(form, "sellerPhone")} hint="Phone or email is required.">
          <Input id="nd-phone" type="tel" className={inputClass} {...form.register("sellerPhone")} />
        </Field>
        <Field label="Email" htmlFor="nd-email" error={err(form, "sellerEmail")}>
          <Input id="nd-email" type="email" className={inputClass} {...form.register("sellerEmail")} />
        </Field>
      </div>
      <Field label="Lead source (optional)" htmlFor="nd-source">
        <Input id="nd-source" list="nd-sources" className={inputClass} {...form.register("leadSource")} />
        <datalist id="nd-sources">
          {leadSources.map((s) => (
            <option key={s} value={s} />
          ))}
        </datalist>
      </Field>
    </section>
  );
}

export function StepSection({ form, today }: { form: Form; today: string }) {
  return (
    <section className="space-y-3">
      <Heading>First next step</Heading>
      <div className="grid gap-2 sm:grid-cols-[1fr_160px]">
        <Field label="Next step" htmlFor="nd-step" error={err(form, "nextStepText")}>
          <Input id="nd-step" className={inputClass} {...form.register("nextStepText")} />
        </Field>
        <Field label="Due" htmlFor="nd-due" error={err(form, "nextStepDue")}>
          <Input id="nd-due" type="date" min={today} className={inputClass} {...form.register("nextStepDue")} />
        </Field>
      </div>
    </section>
  );
}

const DETAILS: [keyof NewDealInput, string, string][] = [
  ["beds", "Beds", "numeric"],
  ["baths", "Baths", "decimal"],
  ["sqft", "Sqft", "numeric"],
  ["yearBuilt", "Year built", "numeric"],
  ["lotSqft", "Lot size (sqft)", "numeric"],
  ["listPrice", "Asking price", "numeric"],
  ["arvEstimate", "ARV (est.)", "numeric"],
  ["repairEstimate", "Repair cost (est.)", "numeric"],
  ["rentEstimateMonthly", "Rent per month (est.)", "numeric"],
];

export function DetailsSection({ form }: { form: Form }) {
  return (
    <details className="group rounded-lg border border-line bg-page px-3 py-2">
      <summary className="flex min-h-10 cursor-pointer list-none items-center text-[15px] font-semibold">
        <span className="mr-2 inline-block transition group-open:rotate-90">›</span> Property details (optional)
      </summary>
      <div className="grid grid-cols-2 gap-2 pt-2 pb-1 sm:grid-cols-3">
        {DETAILS.map(([name, label, mode]) => (
          <Field key={name} label={label} htmlFor={`nd-${name}`} error={err(form, name)}>
            <Input id={`nd-${name}`} inputMode={mode as "numeric"} className={inputClass} {...form.register(name)} />
          </Field>
        ))}
      </div>
    </details>
  );
}
