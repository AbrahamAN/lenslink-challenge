import { useEffect, useState } from "react";
import { api } from "./api";

/** Loads a GET endpoint. Responses that arrive after the path has changed are ignored. */
export function useApi<T>(path: string) {
  const [state, setState] = useState<{ path: string; data?: T; error?: string }>({ path });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let stale = false;
    api<T>(path)
      .then((data) => !stale && setState({ path, data }))
      .catch((error: Error) => !stale && setState({ path, error: error.message }));
    return () => {
      stale = true;
    };
  }, [path, version]);

  const current = state.path === path ? state : undefined;
  return { data: current?.data, error: current?.error, reload: () => setVersion((v) => v + 1) };
}
