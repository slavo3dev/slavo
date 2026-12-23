import clsx from "clsx";
import type { ChangeEvent, InputHTMLAttributes, ReactNode } from "react";
import { describedBy } from "./Field";

/** Radio group in a fieldset with a legend: one choice from several. */
export interface RadioOption {
  value: string;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

interface RadioGroupProps {
  name: string;
  legend: ReactNode;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string, event: ChangeEvent<HTMLInputElement>) => void;
  hint?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** Show options side by side on wider screens. */
  inline?: boolean;
}

export function RadioGroup({ name, legend, options, value, defaultValue, onChange, hint, error, required, inline }: RadioGroupProps) {
  const id = `radio-${name}`;
  return (
    <fieldset aria-describedby={describedBy(id, hint, error)} aria-invalid={error ? true : undefined} className="space-y-3">
      <legend className="text-sm font-semibold text-primary">
        {legend}
        {required ? <span className="text-danger"> *</span> : null}
      </legend>
      {hint ? (
        <p id={`${id}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
      <div className={clsx("grid gap-2", inline && "sm:grid-cols-2")}>
        {options.map((option) => {
          const optionId = `${id}-${option.value}`;
          return (
            <label
              key={option.value}
              htmlFor={optionId}
              className={clsx(
                "flex cursor-pointer items-start gap-3 rounded-xl border border-border bg-white p-4 transition-colors hover:border-primary has-[:checked]:border-accent has-[:checked]:bg-tint",
                option.disabled && "cursor-not-allowed opacity-50",
              )}
            >
              <input
                id={optionId}
                type="radio"
                name={name}
                value={option.value}
                required={required}
                disabled={option.disabled}
                {...(value !== undefined ? { checked: value === option.value } : { defaultChecked: defaultValue === option.value })}
                onChange={onChange ? (event) => onChange(option.value, event) : undefined}
                className="mt-1 h-4 w-4 shrink-0 accent-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-functional"
              />
              <span>
                <span className="block text-sm font-semibold text-primary">{option.label}</span>
                {option.description ? <span className="mt-0.5 block text-sm text-secondary">{option.description}</span> : null}
              </span>
            </label>
          );
        })}
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm font-medium text-danger">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "id"> & {
  id: string;
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
};

/** Single checkbox with its label and optional description. */
export function Checkbox({ id, label, description, error, className, ...rest }: CheckboxProps) {
  return (
    <div className={clsx("flex items-start gap-3", className)}>
      <input
        id={id}
        type="checkbox"
        aria-describedby={describedBy(id, description, error)}
        aria-invalid={error ? true : undefined}
        className="mt-1 h-4 w-4 shrink-0 rounded accent-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-functional"
        {...rest}
      />
      <div>
        <label htmlFor={id} className="text-sm font-semibold text-primary">
          {label}
        </label>
        {description ? (
          <p id={`${id}-hint`} className="mt-0.5 text-sm text-secondary">
            {description}
          </p>
        ) : null}
        {error ? (
          <p id={`${id}-error`} className="mt-0.5 text-sm font-medium text-danger">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
