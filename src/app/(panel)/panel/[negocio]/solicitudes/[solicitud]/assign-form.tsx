"use client";

import { useActionState } from "react";
import { FormError, SelectField, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { assignAction } from "./actions";

type Props = {
  slug: string;
  id: string;
  assignee: string;
  people: Record<string, string>;
};

export function AssignForm({ slug, id, assignee, people }: Props) {
  const [state, action, pending] = useActionState(assignAction, {
    attempt: 0,
    assignee,
  });

  return (
    <form
      key={state.attempt}
      action={action}
      className={styles.form}
      aria-label="Asignar"
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="id" value={id} />
      <SelectField
        label="Quién la hace"
        name="assignee"
        required={false}
        placeholder="Sin asignar"
        options={people}
        defaultValue={state.assignee}
      />
      <FormError message={state.error} />
      {state.saved && (
        <p role="status" className={styles.notice}>
          Asignación guardada.
        </p>
      )}
      <SubmitButton pending={pending}>Guardar</SubmitButton>
    </form>
  );
}
