import clsx from "clsx";
import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

/**
 * Form fields with a visible label, optional hint and error message, all wired
 * to the control with `aria-describedby` and `aria-invalid`. `id` is required
 * so labels work in Server and Client Components alike.
 */

export const controlClasses =
  "block w-full rounded-xl border bg-white px-4 py-3 text-base text-primary placeholder:text-muted transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-functional disabled:cursor-not-allowed disabled:bg-subtle";

interface FieldChrome {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** Visually hide the label but keep it for screen readers. */
  hideLabel?: boolean;
}

export function describedBy(id: string, hint?: ReactNode, error?: ReactNode): string | undefined {
  const ids = [hint ? `${id}-hint` : null, error ? `${id}-error` : null].filter(Boolean);
  return ids.length ? ids.join(" ") : undefined;
}

function Chrome({ id, label, hint, error, hideLabel, required, children }: FieldChrome & { required?: boolean; children: ReactNode }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className={clsx("block text-sm font-semibold text-primary", hideLabel && "sr-only")}>
        {label}
        {required ? <span className="text-danger"> *</span> : null}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

type InputProps = FieldChrome & Omit<InputHTMLAttributes<HTMLInputElement>, "id">;

export function Input({ id, label, hint, error, hideLabel, className, required, ...rest }: InputProps) {
  return (
    <Chrome id={id} label={label} hint={hint} error={error} hideLabel={hideLabel} required={required}>
      <input
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={clsx(controlClasses, error ? "border-danger" : "border-border", className)}
        {...rest}
      />
    </Chrome>
  );
}

type TextareaProps = FieldChrome & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id">;

export function Textarea({ id, label, hint, error, hideLabel, className, required, rows = 4, ...rest }: TextareaProps) {
  return (
    <Chrome id={id} label={label} hint={hint} error={error} hideLabel={hideLabel} required={required}>
      <textarea
        id={id}
        rows={rows}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={clsx(controlClasses, "resize-y leading-7", error ? "border-danger" : "border-border", className)}
        {...rest}
      />
    </Chrome>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

type SelectProps = FieldChrome & Omit<SelectHTMLAttributes<HTMLSelectElement>, "id"> & { options: SelectOption[]; placeholder?: string };

export function Select({ id, label, hint, error, hideLabel, className, required, options, placeholder, ...rest }: SelectProps) {
  return (
    <Chrome id={id} label={label} hint={hint} error={error} hideLabel={hideLabel} required={required}>
      <select
        id={id}
        required={required}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy(id, hint, error)}
        className={clsx(controlClasses, "appearance-none pr-10", error ? "border-danger" : "border-border", className)}
        {...rest}
      >
        {placeholder ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value} disabled={option.disabled}>
            {option.label}
          </option>
        ))}
      </select>
    </Chrome>
  );
}
