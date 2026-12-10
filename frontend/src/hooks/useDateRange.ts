import { useSearchParams } from "react-router-dom";
import { useEffect } from "react";

export function useDateRange(defaultRange: string = "3Y") {
  const [searchParams, setSearchParams] = useSearchParams();
  const urlRange = searchParams.get("range");

  const currentRange =
    urlRange || localStorage.getItem("mmh_range") || defaultRange;

  // Sync back to URL if it's missing but we have it in localStorage
  useEffect(() => {
    if (!urlRange && currentRange) {
      const newParams = new URLSearchParams(searchParams);
      newParams.set("range", currentRange);
      setSearchParams(newParams, { replace: true });
    }
  }, [urlRange, currentRange, searchParams, setSearchParams]);

  const setRange = (range: string) => {
    localStorage.setItem("mmh_range", range);
    const newParams = new URLSearchParams(searchParams);
    newParams.set("range", range);
    setSearchParams(newParams);
  };

  return [currentRange, setRange] as const;
}
