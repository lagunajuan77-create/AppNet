import { formatAddress, type StoredAddress } from "@/modules/bookings/address";
import {
  formatDay,
  formatPreferred,
  formatRule,
} from "@/modules/bookings/messages";
import {
  cleaningTypes,
  type CleaningType,
  type Frequency,
} from "@/modules/bookings/options";
import { phoneLink } from "@/modules/brand/phone";
import inbox from "./inbox.module.css";

type Props = {
  request: StoredAddress & {
    phone: string;
    email: string | null;
    cleaningType: CleaningType;
    area: string;
    preferredDate: Date;
    preferredTime: string;
    frequency: Frequency | null;
    repeatDays: number[];
    repeatUntil: Date | null;
    details: string | null;
  };
};

/** Lo que pidió el cliente, con la dirección ya corregida si ha cambiado. */
export function RequestData({ request }: Props) {
  const { frequency, repeatDays, repeatUntil } = request;
  const address = formatAddress(request);
  return (
    <dl className={inbox.data}>
      <div>
        <dt>Limpieza</dt>
        <dd>{cleaningTypes[request.cleaningType]}</dd>
      </div>
      <div>
        <dt>{frequency ? "Desde" : "Prefiere"}</dt>
        <dd>{formatPreferred(request.preferredDate, request.preferredTime)}</dd>
      </div>
      {frequency && repeatUntil && (
        <>
          <div>
            <dt>Se repite</dt>
            <dd className={inbox.sentence}>
              {formatRule({ frequency, days: repeatDays })}
            </dd>
          </div>
          <div>
            <dt>Hasta</dt>
            <dd>{formatDay(repeatUntil)}</dd>
          </div>
        </>
      )}
      <div>
        <dt>Dirección actual</dt>
        <dd>{address ?? "Sin dirección"}</dd>
      </div>
      {!address && (
        <div>
          <dt>Zona</dt>
          <dd>{request.area}</dd>
        </div>
      )}
      <div>
        <dt>Teléfono</dt>
        <dd>
          <a href={phoneLink(request.phone)}>{request.phone}</a>
        </dd>
      </div>
      {request.email && (
        <div>
          <dt>Correo</dt>
          <dd>{request.email}</dd>
        </div>
      )}
      {request.details && (
        <div className={inbox.details}>
          <dt>Detalles</dt>
          <dd>{request.details}</dd>
        </div>
      )}
    </dl>
  );
}
