"use client";

import { useActionState } from "react";
import { Field, FormError, SelectField, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import {
  durations,
  paymentMethods,
  type Frequency,
} from "@/modules/bookings/options";
import { approveAction } from "./actions";
import { SeriesFields } from "./series-fields";

type Props = {
  slug: string;
  id: string;
  preferred: { date: string; time: string; days: number[]; until: string };
  /** `null` si es puntual. */
  frequency: Frequency | null;
  dates: { min: string; max: string };
  currency: string;
  /** Vacío en modo individual: la visita es del propietario. */
  people: Record<string, string> | null;
};

export function ApprovalForm({
  slug,
  id,
  preferred,
  frequency,
  dates,
  currency,
  people,
}: Props) {
  // Los identificadores van en campos: usar `bind` aquí bloquea el servidor si
  // se envía antes de cargar el JavaScript.
  const [state, action, pending] = useActionState(approveAction, {
    attempt: 0,
    values: { ...preferred, duration: "", price: "", method: "", assignee: "" },
  });
  const { values } = state;

  return (
    <form
      key={state.attempt}
      action={action}
      className={styles.form}
      aria-label="Aprobar"
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="id" value={id} />
      {frequency ? (
        <SeriesFields frequency={frequency} values={values} dates={dates} />
      ) : (
        <>
          <Field
            label="Fecha"
            name="date"
            type="date"
            min={dates.min}
            max={dates.max}
            defaultValue={values.date}
          />
          <Field
            label="Hora"
            name="time"
            type="time"
            defaultValue={values.time}
          />
        </>
      )}
      <SelectField
        label="Duración"
        name="duration"
        placeholder="Elige una opción"
        options={durations}
        defaultValue={values.duration}
      />
      <Field
        label={`Precio por visita (${currency})`}
        name="price"
        inputMode="decimal"
        autoComplete="off"
        placeholder="45,50"
        maxLength={8}
        defaultValue={values.price}
      />
      <SelectField
        label="Pago"
        name="method"
        placeholder="Elige una opción"
        options={paymentMethods}
        defaultValue={values.method}
      />
      {people && (
        <SelectField
          label="Quién la hace"
          name="assignee"
          required={Boolean(frequency)}
          placeholder={frequency ? "Elige una persona" : "Sin asignar"}
          options={people}
          defaultValue={values.assignee}
        />
      )}
      <FormError message={state.error} items={state.conflicts} />
      <SubmitButton pending={pending}>Aprobar</SubmitButton>
    </form>
  );
}
