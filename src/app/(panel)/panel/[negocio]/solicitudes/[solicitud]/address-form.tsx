"use client";

import { useActionState, type ReactNode } from "react";
import { AddressFields } from "@/components/address-fields";
import { FormError, SubmitButton } from "@/components/form";
import styles from "@/components/form.module.css";
import type { Address } from "@/modules/bookings/address";
import type { Country } from "@/modules/brand/options";
import inbox from "../inbox.module.css";
import { updateAddressAction } from "./actions";

type Props = {
  slug: string;
  id: string;
  address: Address;
  country: Country;
  isMissing: boolean;
  /** Mensaje para el cliente; sale solo si cambia una ya aprobada. */
  message: ReactNode;
};

export function AddressForm({
  slug,
  id,
  address,
  country,
  isMissing,
  message,
}: Props) {
  const [state, action, pending] = useActionState(updateAddressAction, {
    attempt: 0,
    values: address,
  });

  return (
    <>
      <details
        className={inbox.edit}
        open={isMissing || state.attempt > 0 || undefined}
      >
        <summary>
          {isMissing ? "Añadir la dirección" : "Corregir la dirección"}
        </summary>
        <form
          key={state.attempt}
          action={action}
          className={styles.form}
          aria-label="Dirección"
        >
          <input type="hidden" name="slug" value={slug} />
          <input type="hidden" name="id" value={id} />
          <AddressFields values={state.values} country={country} />
          <FormError message={state.error} />
          {state.saved && (
            <p role="status" className={styles.notice}>
              Dirección guardada.
            </p>
          )}
          <SubmitButton pending={pending}>Guardar dirección</SubmitButton>
        </form>
      </details>
      {state.notify && message && (
        <div className={inbox.review}>
          <h3>Avisa del cambio a tu cliente</h3>
          {message}
        </div>
      )}
    </>
  );
}
