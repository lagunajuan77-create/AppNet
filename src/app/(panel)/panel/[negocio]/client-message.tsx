"use client";

import { useRef, useState } from "react";
import { TextAreaField } from "@/components/form";
import styles from "@/components/form.module.css";
import { emailLink } from "@/modules/messaging/email";
import { whatsappLink } from "@/modules/messaging/whatsapp";

type Props = {
  label?: string;
  text: string;
  phoneKey: string;
  email: string | null;
  subject: string;
};

/** El propietario revisa el texto y lo envía él mismo. */
export function ClientMessage({
  label = "Texto para el cliente",
  text,
  phoneKey,
  email,
  subject,
}: Props) {
  const whatsapp = whatsappLink(phoneKey, text);
  const container = useRef<HTMLDivElement>(null);
  const [notice, setNotice] = useState<string | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setNotice("Texto copiado.");
    } catch {
      // Sin permiso para copiar, lo deja seleccionado.
      container.current?.querySelector("textarea")?.select();
      setNotice("Pulsa Ctrl + C para copiarlo.");
    }
  }

  return (
    <div ref={container} className={styles.form}>
      <TextAreaField label={label} readOnly rows={10} value={text} />
      {whatsapp ? (
        <a
          href={whatsapp}
          target="_blank"
          rel="noopener noreferrer"
          className={styles.buttonLink}
        >
          Enviar por WhatsApp
        </a>
      ) : (
        <p>
          Su teléfono no lleva prefijo de país: no se puede abrir en WhatsApp.
        </p>
      )}
      {email && (
        <a href={emailLink(email, subject, text)} className={styles.buttonLink}>
          Enviar por correo
        </a>
      )}
      <button
        type="button"
        className={`${styles.button} ${styles.secondary}`}
        onClick={copy}
      >
        Copiar texto
      </button>
      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}
    </div>
  );
}
