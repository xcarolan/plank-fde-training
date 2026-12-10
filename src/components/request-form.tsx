"use client";

import { useActionState, type ReactNode } from "react";
import { submitRequest, type RequestFormState } from "@/app/requests/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import { Textarea } from "@/components/ui/textarea";

type Props = {
  // Passed in from the page so this client bundle doesn't pull in zod.
  teams: readonly string[];
  priorities: readonly string[];
  defaultPriority: string;
};

export function RequestForm({ teams, priorities, defaultPriority }: Props) {
  const [state, formAction, pending] = useActionState<
    RequestFormState,
    FormData
  >(submitRequest, {});
  const errors = state.errors ?? {};
  const values = state.values ?? {};

  return (
    // The key remounts the fields with the submitted values after each error,
    // since React resets a form once its action finishes.
    <form
      key={JSON.stringify(values)}
      action={formAction}
      noValidate
      className="flex flex-col gap-5"
    >
      <Field id="title" label="Title" errors={errors.title}>
        <Input
          id="title"
          name="title"
          defaultValue={values.title}
          aria-invalid={!!errors.title}
          aria-describedby={errors.title ? "title-error" : undefined}
        />
      </Field>

      <Field id="details" label="Details" errors={errors.details}>
        <Textarea
          id="details"
          name="details"
          defaultValue={values.details}
          aria-invalid={!!errors.details}
          aria-describedby={errors.details ? "details-error" : undefined}
        />
      </Field>

      <div className="grid grid-cols-2 gap-3">
        <Field id="team" label="Team" errors={errors.team}>
          <NativeSelect
            id="team"
            name="team"
            className="w-full"
            defaultValue={values.team ?? teams[0]}
            aria-invalid={!!errors.team}
            aria-describedby={errors.team ? "team-error" : undefined}
          >
            {teams.map((team) => (
              <NativeSelectOption key={team} value={team}>
                {team}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        <Field id="priority" label="Priority" errors={errors.priority}>
          <NativeSelect
            id="priority"
            name="priority"
            className="w-full"
            defaultValue={values.priority ?? defaultPriority}
            aria-invalid={!!errors.priority}
            aria-describedby={errors.priority ? "priority-error" : undefined}
          >
            {priorities.map((priority) => (
              <NativeSelectOption key={priority} value={priority}>
                {priority}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>
      </div>

      <div>
        <Button type="submit" disabled={pending}>
          {pending ? "Submitting…" : "Submit request"}
        </Button>
      </div>
    </form>
  );
}

function Field({
  id,
  label,
  errors,
  children,
}: {
  id: string;
  label: string;
  errors?: string[];
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {errors && (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {errors.join(" ")}
        </p>
      )}
    </div>
  );
}
