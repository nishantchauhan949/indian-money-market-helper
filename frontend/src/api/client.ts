const BASE_URL = (import.meta.env.VITE_BACKEND_URL || "").replace(/\/+$/, "");

export async function fetchApi<T>(
  endpoint: string,
  options?: RequestInit,
): Promise<T> {
  let path = endpoint;
  if (endpoint === "/health") {
    path = "/api/health";
  } else if (!endpoint.startsWith("/api")) {
    path = `/api/v1${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;
  }

  const url = `${BASE_URL}${path}`;
  const response = await fetch(url, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
  });

  if (!response.ok) {
    throw new Error(`API error: ${response.statusText}`);
  }

  if (response.status === 204) {
    return null as T;
  }

  return response.json();
}
