import type { InputHTMLAttributes } from "react";
import styles from "./form.module.css";

type FieldProps = InputHTMLAttributes<HTMLInputElement> & { label: string };

export function Field({ label, ...input }: FieldProps) {
  return (
    <label className={styles.field}>
      {label}
      <input required {...input} />
    </label>
  );
}

export function FormError({ message }: { message?: string | null }) {
  return message ? (
    <p role="alert" className={styles.error}>
      {message}
    </p>
  ) : null;
}

export function SubmitButton({
  pending,
  children,
}: {
  pending: boolean;
  children: string;
}) {
  return (
    <button type="submit" className={styles.button} disabled={pending}>
      {pending ? "Un momento…" : children}
    </button>
  );
}
