import { SelectField } from "@/components/form";
import {
  monthDays,
  weekdays,
  type Frequency,
} from "@/modules/bookings/options";
import { daysField } from "@/modules/bookings/recurrence";
import styles from "./form.module.css";

type Props = { frequency: Frequency; days: number[]; required?: boolean };

/** Qué días se repite: varios de la semana, uno, o un día del mes. */
export function RepeatDays({ frequency, days, required = false }: Props) {
  const name = daysField(frequency);
  if (frequency === "DAILY") {
    return (
      <fieldset className={styles.choices}>
        <legend>Días de la semana</legend>
        {Object.entries(weekdays).map(([value, label]) => (
          <label key={value} className={styles.choice}>
            <input
              type="checkbox"
              name={name}
              value={value}
              defaultChecked={days.includes(Number(value))}
            />
            {label}
          </label>
        ))}
      </fieldset>
    );
  }
  const monthly = frequency === "MONTHLY";
  return (
    <SelectField
      label={monthly ? "Día del mes" : "Día de la semana"}
      name={name}
      required={required}
      placeholder="Elige un día"
      options={monthly ? monthDays : weekdays}
      defaultValue={days[0] ?? ""}
    />
  );
}
