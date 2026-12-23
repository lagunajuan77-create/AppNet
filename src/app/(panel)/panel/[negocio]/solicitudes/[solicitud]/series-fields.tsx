"use client";

import { useState, type FormEvent } from "react";
import { Field } from "@/components/form";
import styles from "@/components/form.module.css";
import { RepeatDays } from "@/components/repeat-days";
import { formatDay } from "@/modules/bookings/messages";
import { frequencies, type Frequency } from "@/modules/bookings/options";
import {
  lastSeriesEnd,
  readDays,
  seriesDates,
  seriesKey,
} from "@/modules/bookings/recurrence";
import inbox from "../inbox.module.css";

type When = { date: string; until: string; days: number[] };

type Props = {
  frequency: Frequency;
  values: When & { time: string };
  dates: { min: string; max: string };
};

/** Cuándo se hace la serie, con todas las fechas que se van a crear. */
export function SeriesFields({ frequency, values, dates }: Props) {
  const [{ date, until, days }, setWhen] = useState<When>(values);
  const rule = { frequency, days };
  const list = seriesDates(rule, date, until);

  function update(event: FormEvent<HTMLDivElement>) {
    const { form } = event.target as HTMLInputElement | HTMLSelectElement;
    if (!form) return;
    const data = new FormData(form);
    setWhen({
      date: String(data.get("date")),
      until: String(data.get("until")),
      days: readDays(data, frequency),
    });
  }

  return (
    <div className={styles.form} onChange={update}>
      <RepeatDays frequency={frequency} days={values.days} required />
      <Field
        label="Fecha de inicio"
        name="date"
        type="date"
        min={dates.min}
        max={dates.max}
        defaultValue={values.date}
      />
      <Field
        label="Repetir hasta"
        name="until"
        type="date"
        min={dates.min}
        max={lastSeriesEnd(dates.max)}
        defaultValue={values.until}
      />
      <Field label="Hora" name="time" type="time" defaultValue={values.time} />
      <input type="hidden" name="frequency" value={frequency} />
      {/* El servidor comprueba que se aprueban las mismas fechas que se ven. */}
      <input
        type="hidden"
        name="reviewed"
        value={seriesKey(rule, date, until)}
      />
      <div>
        <p id="fechas-serie">
          <strong>Visitas que se crearán: {list.length}</strong> (
          {frequencies[frequency].toLowerCase()})
        </p>
        {list.length > 0 ? (
          <ol
            className={inbox.dates}
            aria-labelledby="fechas-serie"
            tabIndex={0}
          >
            {list.map((day) => (
              <li key={day}>{formatDay(new Date(`${day}T00:00:00Z`))}</li>
            ))}
          </ol>
        ) : (
          <p className={inbox.help}>
            Elige los días y una fecha final entre la primera visita y 12 meses
            después.
          </p>
        )}
      </div>
    </div>
  );
}
