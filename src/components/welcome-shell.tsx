import Link from "next/link";
import type { ReactNode } from "react";
import { Icon } from "./icon";
import styles from "./welcome-shell.module.css";

/** Marco de las pantallas de cuenta: presentación a un lado, formulario al otro. */
export function WelcomeShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.shell}>
      <aside className={styles.promo}>
        <Link href="/" className={styles.brand}>
          <span className={styles.mark}>
            <Icon name="sparkle" />
          </span>
          AppNet
        </Link>
        <div className={styles.message}>
          <p className={styles.title}>Tu negocio de limpieza, en orden.</p>
          <p>
            Un espacio propio, con tu marca y tus datos separados del resto.
          </p>
        </div>
      </aside>
      <div className={styles.content}>{children}</div>
    </div>
  );
}
