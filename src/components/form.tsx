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
  /** Primera opción, con valor vacío. */
  placeholder?: string;
};

export function SelectField({
  label,
  options,
  placeholder,
  ...select
}: SelectFieldProps) {
  return (
    <label className={styles.field}>
      {label}
      <select required {...select}>
        {placeholder && <option value="">{placeholder}</option>}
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

type FormErrorProps = {
  message?: string | null;
  /** Lo que hay que corregir, si son varias cosas. */
  items?: string[];
};

export function FormError({ message, items }: FormErrorProps) {
  if (!message) return null;
  return items?.length ? (
    <div role="alert" className={styles.error}>
      <p>{message}</p>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  ) : (
    <p role="alert" className={styles.error}>
      {message}
    </p>
  );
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
