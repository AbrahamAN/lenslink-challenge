export class ApiError extends Error {
  constructor(
    message: string,
    readonly fields: Record<string, string[] | undefined> = {},
  ) {
    super(message);
  }
}

/** Calls the JSON API and turns every failure into an ApiError with a readable message. */
export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: options.method,
    headers: options.body === undefined ? {} : { "content-type": "application/json" },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }).catch(() => {
    throw new ApiError("Cannot reach the server. Check your connection.");
  });

  if (response.status === 204) return undefined as T;

  const data = await response.json().catch(() => null);
  if (!response.ok || data === null) {
    throw new ApiError(data?.error ?? "Something went wrong. Please try again.", data?.fields);
  }
  return data as T;
}
