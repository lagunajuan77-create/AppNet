import type { ChangeResult } from "@/modules/calendar/changes";
import type { ApprovalResult } from "./approvals";
import { formatDay, formatTime, formatVisit } from "./messages";

type Result = ApprovalResult | ChangeResult;

export const RELOAD = "Recarga la página e inténtalo de nuevo.";

/** Lo que se le dice al propietario si no se ha podido guardar. */
export function describeResult(result: Result) {
  switch (result.type) {
    case "done":
      return undefined;
    case "already-resolved":
      return "Esta solicitud ya está resuelta.";
    case "cancelled":
      return "Esta visita está cancelada: ya no se puede cambiar.";
    case "past":
      return "Esta visita ya ha empezado: no se puede mover ni reasignar.";
    case "missing-address":
      return "Falta la dirección de la limpieza. Añádela antes de aprobar.";
    case "invalid-date":
      return "Elige una fecha y una hora futuras, como mucho a un año.";
    case "invalid-person":
      return "Esa persona ya no está en tu equipo. Elige otra.";
    case "same-series":
      return "Esta serie ya tiene otra visita a esa hora. Elige otra fecha u hora.";
    case "invalid-days":
      return "Elige qué días se repite.";
    case "invalid-end":
      return "La fecha final debe estar entre la primera visita y 12 meses después.";
    case "dates-changed":
      return "Las fechas han cambiado. Revisa la lista y vuelve a pulsar Aprobar.";
    case "missing-hour": {
      const day = formatDay(new Date(`${result.date}T00:00:00Z`));
      return `Esa hora no existe el ${day}, porque cambia el reloj. Elige otra hora.`;
    }
    case "person-required":
      return "Elige quién hará las visitas para poder comprobar todas las fechas.";
    case "conflict": {
      const conflicts = describeConflicts(result);
      return conflicts.length === 1
        ? `Se solapa con la visita de ${conflicts[0]}. Cambia los datos y vuelve a intentarlo.`
        : `No se ha creado ninguna visita: ${conflicts.length} se solapan con otras. Cambia los datos y vuelve a intentarlo.`;
    }
  }
}

export function describeConflicts(result: Result) {
  if (result.type !== "conflict") return [];
  const { conflicts, timeZone } = result;
  return conflicts.map(({ customerName, startsAt, endsAt }) => {
    const start = formatVisit(startsAt, timeZone);
    return `${customerName}: ${start} hasta las ${formatTime(endsAt, timeZone)}`;
  });
}
