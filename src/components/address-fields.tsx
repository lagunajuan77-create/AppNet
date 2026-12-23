import {
  ADDRESS_LIMITS,
  postalCodes,
  type Address,
} from "@/modules/bookings/address";
import type { Country } from "@/modules/brand/options";
import { Field } from "./form";

type Props = {
  values: Address;
  country: Country;
  /** Solo si la dirección es de quien rellena el formulario. */
  autoComplete?: boolean;
};

export function AddressFields({ values, country, autoComplete }: Props) {
  const { pattern, example } = postalCodes[country];
  const complete = (name: string) => (autoComplete ? name : "off");
  return (
    <>
      <Field
        label="Calle y número"
        name="street"
        autoComplete={complete("address-line1")}
        maxLength={ADDRESS_LIMITS.street}
        defaultValue={values.street}
      />
      <Field
        label="Piso y puerta (opcional)"
        name="unit"
        autoComplete={complete("address-line2")}
        maxLength={ADDRESS_LIMITS.unit}
        required={false}
        defaultValue={values.unit}
      />
      <Field
        label="Código postal"
        name="postalCode"
        autoComplete={complete("postal-code")}
        placeholder={example}
        pattern={pattern}
        title={`Por ejemplo, ${example}`}
        maxLength={example.length}
        defaultValue={values.postalCode}
      />
      <Field
        label="Municipio"
        name="city"
        autoComplete={complete("address-level2")}
        maxLength={ADDRESS_LIMITS.city}
        defaultValue={values.city}
      />
    </>
  );
}
