"use client";

import { useCallback, useEffect, useState } from "react";
import { v1, type V1Result } from "lib/learning/api/client";

export type Load<T> = { status: "loading" } | { status: "ready"; data: T } | { status: "no_plan" } | { status: "not_ready" } | { status: "error"; message: string };

/** Loads one v1 resource; `reload` fetches it again. "No saved plan" and "not switched on" are states, not errors. */
export function useV1<T>(path: string): { load: Load<T>; reload: () => Promise<void> } {
  const [load, setLoad] = useState<Load<T>>({ status: "loading" });
  const reload = useCallback(async () => {
    const result: V1Result<T> = await v1<T>(path);
    if (result.ok) setLoad({ status: "ready", data: result.data });
    else if (result.code === "NOT_READY") setLoad({ status: "not_ready" });
    else if (result.code === "NOT_FOUND") setLoad({ status: "no_plan" });
    else setLoad({ status: "error", message: result.message });
  }, [path]);
  useEffect(() => {
    void reload();
  }, [reload]);
  return { load, reload };
}
