"use client";

import { useActionState } from "react";
import { AddressFields } from "@/components/address-fields";
import {
  Field,
  FormError,
  SelectField,
  SubmitButton,
  TextAreaField,
} from "@/components/form";
import formStyles from "@/components/form.module.css";
import { Icon } from "@/components/icon";
import { RepeatDays } from "@/components/repeat-days";
import {
  cleaningTypes,
  frequencies,
  REQUEST_LIMITS,
  requestModes,
  requestTimes,
  type Frequency,
} from "@/modules/bookings/options";
import { lastSeriesEnd } from "@/modules/bookings/recurrence";
import type { Country } from "@/modules/brand/options";
import { EMAIL_MAX_LENGTH } from "@/modules/messaging/email";
import { submitRequestAction } from "./actions";
import styles from "./page.module.css";

type Props = {
  slug: string;
  businessName: string;
  submissionId: string;
  country: Country;
  dates: { min: string; max: string };
  /** En la vista previa se ve el formulario, pero no se puede enviar. */
  disabled: boolean;
};

const empty = {
  name: "",
  phone: "",
  email: "",
  cleaningType: "",
  address: { street: "", unit: "", postalCode: "", city: "" },
  date: "",
  time: "",
  mode: "ONCE",
  frequency: "",
  days: [],
  until: "",
  details: "",
};

export function RequestForm({
  slug,
  businessName,
  submissionId,
  country,
  dates,
  disabled,
}: Props) {
  // Sin `bind` aquí: crearía una acción nueva en cada pintado y, si se envía
  // antes de cargar el JavaScript, el servidor pintaría sin fin.
  const [state, action, pending] = useActionState(submitRequestAction, {
    attempt: 0,
    values: empty,
  });
  const { values } = state;

  if (state.sent) {
    return (
      <div role="status" className={styles.sent}>
        <span className={styles.check}>
          <Icon name="check" size={40} />
        </span>
        <h2>Solicitud recibida</h2>
        <p>
          Está <strong>pendiente</strong>: todavía no es una cita confirmada.
        </p>
        <p>{businessName} la revisará y se pondrá en contacto contigo.</p>
      </div>
    );
  }

  return (
    <form
      key={state.attempt}
      action={action}
      className={formStyles.form}
      aria-label="Solicitar una limpieza"
    >
      <fieldset disabled={disabled} className={styles.fields}>
        <input type="hidden" name="slug" value={slug} />
        <input type="hidden" name="submissionId" value={submissionId} />
        <Field
          label="Tu nombre"
          name="name"
          autoComplete="name"
          maxLength={REQUEST_LIMITS.name}
          defaultValue={values.name}
        />
        <Field
          label="Teléfono"
          name="phone"
          type="tel"
          autoComplete="tel"
          maxLength={REQUEST_LIMITS.phone}
          defaultValue={values.phone}
        />
        <Field
          label="Correo (opcional)"
          name="email"
          type="email"
          autoComplete="email"
          maxLength={EMAIL_MAX_LENGTH}
          required={false}
          defaultValue={values.email}
        />
        <SelectField
          label="Tipo de limpieza"
          name="cleaningType"
          options={{ "": "Elige una opción", ...cleaningTypes }}
          defaultValue={values.cleaningType}
        />
        <AddressFields values={values.address} country={country} autoComplete />
        <p className={styles.privacy}>
          La dirección se usa para organizar la limpieza.
        </p>
        <fieldset className={formStyles.choices}>
          <legend>¿Puntual o recurrente?</legend>
          {Object.entries(requestModes).map(([value, label]) => (
            <label key={value} className={formStyles.choice}>
              <input
                type="radio"
                name="mode"
                value={value}
                defaultChecked={values.mode === value}
              />
              {label}
            </label>
          ))}
        </fieldset>
        {/* Los estilos enseñan solo lo que toca, también sin JavaScript. */}
        <div className={styles.repeat}>
          <SelectField
            label="¿Cada cuánto?"
            name="frequency"
            required={false}
            placeholder="Elige una opción"
            options={frequencies}
            defaultValue={values.frequency}
          />
          {(Object.keys(frequencies) as Frequency[]).map((frequency) => (
            <div key={frequency} className={styles.days} data-for={frequency}>
              <RepeatDays
                frequency={frequency}
                days={values.frequency === frequency ? values.days : []}
              />
              {frequency === "MONTHLY" && (
                <p className={styles.privacy}>
                  Si un mes no tiene ese día, será el último del mes.
                </p>
              )}
            </div>
          ))}
          <Field
            label="Repetir hasta (máximo 12 meses)"
            name="until"
            type="date"
            min={dates.min}
            max={lastSeriesEnd(dates.max)}
            required={false}
            defaultValue={values.until}
          />
          <p className={styles.privacy}>
            La primera limpieza será el primer día elegido a partir de la fecha
            preferida.
          </p>
        </div>
        <div className={styles.when}>
          <Field
            label="Fecha preferida"
            name="date"
            type="date"
            min={dates.min}
            max={dates.max}
            defaultValue={values.date}
          />
          <SelectField
            label="Hora preferida"
            name="time"
            placeholder="Elige una hora"
            options={requestTimes}
            defaultValue={values.time}
          />
        </div>
        <TextAreaField
          label="Detalles (opcional)"
          name="details"
          rows={4}
          maxLength={REQUEST_LIMITS.details}
          defaultValue={values.details}
        />
        <p className={styles.privacy}>
          {businessName} usará estos datos para gestionar tu solicitud y, si se
          acepta, coordinar la limpieza.
        </p>
        <FormError message={state.error} />
        <SubmitButton pending={pending}>Enviar solicitud</SubmitButton>
      </fieldset>
    </form>
  );
}
