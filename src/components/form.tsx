import type {
  InputHTMLAttributes,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from "react";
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

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  options: Record<string, string>;
};

export function SelectField({ label, options, ...select }: SelectFieldProps) {
  return (
    <label className={styles.field}>
      {label}
      <select required {...select}>
        {Object.entries(options).map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}

type TextAreaFieldProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  label: string;
};

export function TextAreaField({ label, ...textarea }: TextAreaFieldProps) {
  return (
    <label className={styles.field}>
      {label}
      <textarea {...textarea} />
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
