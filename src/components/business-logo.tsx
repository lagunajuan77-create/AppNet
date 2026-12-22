import Image from "next/image";
import { Icon } from "./icon";
import styles from "./business-logo.module.css";

type Props = {
  business: { slug: string; name: string; logoKey: string | null };
  size: number;
};

/** Logo del negocio o, si no tiene, un símbolo con sus colores. */
export function BusinessLogo({ business, size }: Props) {
  const { slug, name, logoKey } = business;
  const style = { width: size, height: size };
  if (!logoKey) {
    return (
      <span className={styles.placeholder} style={style}>
        <Icon name="sparkle" size={size * 0.55} />
      </span>
    );
  }
  // El final de la clave cambia con cada logo y evita ver uno antiguo.
  const version = logoKey.split("/").at(-1);
  return (
    // El margen deja la imagen entera dentro del marco redondeado.
    <span className={styles.logo} style={{ ...style, padding: size * 0.09 }}>
      <Image
        src={`/api/v1/negocios/${slug}/logo?v=${version}`}
        alt={`Logo de ${name}`}
        width={size}
        height={size}
        unoptimized
      />
    </span>
  );
}
