import {
  useId,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";

type FieldProps = { label: string; error?: string };
type ControlProps = { id: string; className: string; "aria-invalid"?: true; "aria-describedby"?: string };

const controlClass = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 aria-invalid:border-red-500";

/** Label and error message wired to a form control for screen readers. */
function Labelled({ label, error, children }: FieldProps & { children: (props: ControlProps) => ReactNode }) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {children({
        id,
        className: controlClass,
        "aria-invalid": error ? true : undefined,
        "aria-describedby": error ? `${id}-error` : undefined,
      })}
      {error && (
        <p id={`${id}-error`} className="mt-1 text-sm text-red-700">
          {error}
        </p>
      )}
    </div>
  );
}

export function Field({ label, error, ...props }: FieldProps & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <Labelled label={label} error={error}>
      {(control) => <input {...control} {...props} />}
    </Labelled>
  );
}

export function TextArea({ label, error, ...props }: FieldProps & TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <Labelled label={label} error={error}>
      {(control) => <textarea rows={3} {...control} {...props} />}
    </Labelled>
  );
}

export function Select({ label, error, ...props }: FieldProps & SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <Labelled label={label} error={error}>
      {(control) => <select {...control} {...props} />}
    </Labelled>
  );
}

export function Button({ className = "", ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`rounded-md bg-indigo-600 px-4 py-2 font-medium text-white hover:bg-indigo-700 disabled:opacity-50 ${className}`}
      {...props}
    />
  );
}

export function ErrorMessage({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">
      {message}
    </p>
  );
}

export function SuccessMessage({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p role="status" className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-800">
      {message}
    </p>
  );
}

/** Placeholder while data is loading, or the reason it failed. */
export function Loading({ error }: { error?: string }) {
  return error ? <ErrorMessage message={error} /> : <p className="text-slate-500">Loading…</p>;
}
