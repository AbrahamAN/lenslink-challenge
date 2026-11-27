import { useState, type FormEvent } from "react";
import { z } from "zod";
import { ApiError } from "./api";

type FieldErrors = Record<string, string[] | undefined>;

/**
 * Validates a form with the same schema the server uses, then submits it.
 * The client check is for quick feedback only; the server validates again.
 */
export function useZodForm<S extends z.ZodType>(schema: S, submit: (data: z.output<S>) => Promise<void>) {
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState("");
  const [pending, setPending] = useState(false);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const parsed = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setFieldErrors(z.flattenError(parsed.error).fieldErrors as FieldErrors);
      return;
    }
    setFieldErrors({});
    setPending(true);
    try {
      await submit(parsed.data);
    } catch (error) {
      if (!(error instanceof ApiError)) throw error;
      setFieldErrors(error.fields);
      setFormError(error.message);
    } finally {
      setPending(false);
    }
  };

  const errorFor = (field: string) => fieldErrors[field]?.[0];

  return { onSubmit, errorFor, formError, pending };
}
