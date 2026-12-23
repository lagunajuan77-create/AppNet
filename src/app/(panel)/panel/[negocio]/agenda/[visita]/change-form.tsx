"use client";

import { useActionState } from "react";
import { Field, FormError, SelectField, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import { movedText } from "@/modules/bookings/messages";
import type { CleaningType } from "@/modules/bookings/options";
import { ClientMessage } from "../../client-message";
import inbox from "../../solicitudes/inbox.module.css";
import { changeAction, type ChangeState } from "./actions";

type Props = {
  slug: string;
  id: string;
  values: ChangeState["values"];
  dates: { min: string; max: string };
  /** `null` en modo individual: no se elige persona. */
  people: Record<string, string> | null;
  contact: { phoneKey: string; email: string | null; subject: string };
  /** La visita tal como está guardada, para el mensaje. */
  visit: {
    clientName: string;
    businessName: string;
    cleaningType: CleaningType;
    startsAt: Date;
    timeZone: string;
    isSeries: boolean;
  };
};

/** Un solo envío: así se puede resolver un conflicto cambiando ambas cosas. */
export function ChangeForm({
  slug,
  id,
  values,
  dates,
  people,
  contact,
  visit,
}: Props) {
  const [state, action, pending] = useActionState(changeAction, {
    attempt: 0,
    values,
  });

  return (
    <>
      <form
        key={state.attempt}
        action={action}
        className={styles.form}
        aria-label="Cambiar la visita"
      >
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="id" value={id} />
        <Field
          label="Fecha"
          name="date"
          type="date"
          min={dates.min}
          max={dates.max}
          defaultValue={state.values.date}
        />
        <Field
          label="Hora"
          name="time"
          type="time"
          defaultValue={state.values.time}
        />
        {people && (
          <SelectField
            label="Quién la hace"
            name="assignee"
            required={false}
            placeholder="Sin asignar"
            options={people}
            defaultValue={state.values.assignee}
          />
        )}
        <FormError message={state.error} />
        {state.saved && (
          <p role="status" className={styles.notice}>
            Cambios guardados.
          </p>
        )}
        <SubmitButton pending={pending}>Guardar cambios</SubmitButton>
      </form>
      {state.movedFrom && (
        <div className={inbox.review}>
          <h3>Avisa del cambio a tu cliente</h3>
          <ClientMessage
            {...contact}
            text={movedText({ ...visit, from: new Date(state.movedFrom) })}
          />
        </div>
      )}
    </>
  );
}
