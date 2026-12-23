"use client";

import { useActionState } from "react";
import {
  Field,
  FormError,
  SelectField,
  SubmitButton,
  TextAreaField,
} from "@/components/form";
import formStyles from "@/components/form.module.css";
import { Icon } from "@/components/icon";
import { cleaningTypes, REQUEST_LIMITS } from "@/modules/bookings/options";
import { EMAIL_MAX_LENGTH } from "@/modules/messaging/email";
import { submitRequestAction } from "./actions";
import styles from "./page.module.css";

type Props = {
  slug: string;
  businessName: string;
  submissionId: string;
  dates: { min: string; max: string };
  /** En la vista previa se ve el formulario, pero no se puede enviar. */
  disabled: boolean;
};

const empty = {
  name: "",
  phone: "",
  email: "",
  cleaningType: "",
  area: "",
  date: "",
  time: "",
  details: "",
};

export function RequestForm({
  slug,
  businessName,
  submissionId,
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
        <Field
          label="Zona o código postal"
          name="area"
          autoComplete="postal-code"
          maxLength={REQUEST_LIMITS.area}
          defaultValue={values.area}
        />
        <div className={styles.when}>
          <Field
            label="Fecha preferida"
            name="date"
            type="date"
            min={dates.min}
            max={dates.max}
            defaultValue={values.date}
          />
          <Field
            label="Hora preferida"
            name="time"
            type="time"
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
