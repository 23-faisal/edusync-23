"use client";

import { FieldError } from "@/components/academic/FormHelpers";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { AcademicFormState } from "@/lib/academic/action-state";

export type SchoolFormValues = {
  id?: string;
  code: string;
  name: string;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
  website: string | null;
};

export function SchoolFormFields({
  state,
  pending,
  school,
}: {
  state: AcademicFormState;
  pending: boolean;
  school?: SchoolFormValues;
}) {
  return (
    <>
      {school?.id ? (
        <input type="hidden" name="id" value={school.id} />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="school-code">School ID</Label>
          <Input
            id="school-code"
            name="code"
            defaultValue={school?.code ?? ""}
            placeholder="e.g. GREENWOOD"
            required
            disabled={pending}
            autoCapitalize="characters"
            autoComplete="off"
            aria-invalid={state.fieldErrors?.code ? true : undefined}
          />
          <p className="text-xs text-muted-foreground">
            Globally unique. Users enter this School ID when signing in.
          </p>
          <FieldError message={state.fieldErrors?.code} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="school-name">School name</Label>
          <Input
            id="school-name"
            name="name"
            defaultValue={school?.name ?? ""}
            placeholder="Greenwood High School"
            required
            disabled={pending}
            aria-invalid={state.fieldErrors?.name ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.name} />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="school-contact-email">Contact email</Label>
          <Input
            id="school-contact-email"
            name="contactEmail"
            type="email"
            defaultValue={school?.contactEmail ?? ""}
            placeholder="office@school.example"
            disabled={pending}
            aria-invalid={state.fieldErrors?.contactEmail ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.contactEmail} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="school-contact-phone">Contact phone</Label>
          <Input
            id="school-contact-phone"
            name="contactPhone"
            type="tel"
            defaultValue={school?.contactPhone ?? ""}
            placeholder="+92 300 1234567"
            disabled={pending}
            aria-invalid={state.fieldErrors?.contactPhone ? true : undefined}
          />
          <FieldError message={state.fieldErrors?.contactPhone} />
        </div>
      </div>

      <div className="space-y-2">
        <Label htmlFor="school-website">Website</Label>
        <Input
          id="school-website"
          name="website"
          type="url"
          defaultValue={school?.website ?? ""}
          placeholder="https://school.example"
          disabled={pending}
          aria-invalid={state.fieldErrors?.website ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.website} />
      </div>

      <div className="space-y-2">
        <Label htmlFor="school-address">Address</Label>
        <Textarea
          id="school-address"
          name="address"
          defaultValue={school?.address ?? ""}
          placeholder="Street, city, region"
          disabled={pending}
          aria-invalid={state.fieldErrors?.address ? true : undefined}
        />
        <FieldError message={state.fieldErrors?.address} />
      </div>
    </>
  );
}
