"use client";

import clsx from "clsx";
import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useId, useState, type InputHTMLAttributes } from "react";

/**
 * A password input with an eye button that shows or hides what was typed.
 * It renders only the control (no label), so it drops into existing forms;
 * pass the same className the old `<input type="password">` had. The input
 * gets right padding so text never runs under the button.
 */
export type PasswordInputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  /** Classes for the wrapper, e.g. to keep the field full width. */
  wrapperClassName?: string;
};

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(function PasswordInput(
  { className, wrapperClassName, id, autoComplete = "current-password", ...props },
  ref,
) {
  const [visible, setVisible] = useState(false);
  const generatedId = useId();
  const inputId = id || generatedId;
  const label = visible ? "Hide password" : "Show password";

  return (
    <div className={clsx("relative", wrapperClassName)}>
      <input
        {...props}
        ref={ref}
        id={inputId}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        className={clsx(className, "!pr-12")}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        aria-controls={inputId}
        aria-pressed={visible}
        title={label}
        className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-muted transition-colors hover:text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-functional"
      >
        {visible ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
});
