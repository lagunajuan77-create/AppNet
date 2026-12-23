import { formatPreferred } from "@/modules/bookings/messages";
import { cleaningTypes, type CleaningType } from "@/modules/bookings/options";
import { phoneLink } from "@/modules/brand/phone";
import inbox from "./inbox.module.css";

type Props = {
  request: {
    phone: string;
    email: string | null;
    cleaningType: CleaningType;
    area: string;
    preferredDate: Date;
    preferredTime: string;
    details: string | null;
  };
};

/** Lo que pidió el cliente. */
export function RequestData({ request }: Props) {
  return (
    <dl className={inbox.data}>
      <div>
        <dt>Limpieza</dt>
        <dd>{cleaningTypes[request.cleaningType]}</dd>
      </div>
      <div>
        <dt>Prefiere</dt>
        <dd>{formatPreferred(request.preferredDate, request.preferredTime)}</dd>
      </div>
      <div>
        <dt>Zona</dt>
        <dd>{request.area}</dd>
      </div>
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
