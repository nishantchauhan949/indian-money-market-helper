import { useState, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";

export function useDualSyncState<T>(
  key: string,
  defaultValue: T,
  serialize: (val: T) => string = String,
  deserialize: (str: string) => T = (str) => str as unknown as T,
) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [state, setState] = useState<T>(() => {
    const fromUrl = searchParams.get(key);
    if (fromUrl !== null) return deserialize(fromUrl);

    const fromStorage = localStorage.getItem(`mmh_dualsync_${key}`);
    if (fromStorage !== null) return deserialize(fromStorage);

    return defaultValue;
  });

  const serializeRef = useRef(serialize);
  useEffect(() => {
    serializeRef.current = serialize;
  }, [serialize]);

  useEffect(() => {
    const serialized = serializeRef.current(state);
    localStorage.setItem(`mmh_dualsync_${key}`, serialized);

    // Check if the URL actually needs to be updated BEFORE calling setSearchParams
    // This prevents infinite loops with React Router's history API
    if (searchParams.get(key) !== serialized) {
      setSearchParams(
        (prev) => {
          const newParams = new URLSearchParams(prev);
          newParams.set(key, serialized);
          return newParams;
        },
        { replace: true },
      );
    }
  }, [key, state, searchParams, setSearchParams]);

  return [state, setState] as const;
}
