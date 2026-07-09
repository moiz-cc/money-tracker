import axios, { AxiosError } from "axios";

const API_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:4000";

// eas.json ships a placeholder for EXPO_PUBLIC_API_URL until you fill in a
// real deployed URL. A build made without editing it would otherwise fail
// every single request with an opaque DNS error — this makes the mistake
// obvious instead.
const IS_UNCONFIGURED_URL = API_URL.includes("REPLACE_WITH");
if (IS_UNCONFIGURED_URL) {
  console.error(
    `EXPO_PUBLIC_API_URL is still the eas.json placeholder ("${API_URL}"). ` +
      "Every API request will fail until this is set to your real deployed API URL."
  );
}

export const api = axios.create({
  baseURL: API_URL,
  timeout: 15000,
});

let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

api.interceptors.request.use((config) => {
  if (authToken) {
    config.headers.Authorization = `Bearer ${authToken}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error: AxiosError) => {
    if (error.response?.status === 401 && onUnauthorized) {
      onUnauthorized();
    }
    return Promise.reject(error);
  }
);

export function getApiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      if (IS_UNCONFIGURED_URL) {
        return "This app was built without a real API URL configured (eas.json still has the placeholder). Rebuild after setting EXPO_PUBLIC_API_URL.";
      }
      return "Can't reach the server. Check your connection and try again.";
    }
    const data = error.response.data as { error?: string } | undefined;
    return data?.error ?? "Something went wrong. Please try again.";
  }
  return "Something went wrong. Please try again.";
}

export function getApiFieldErrors(error: unknown): Record<string, string> {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { details?: { path: string; message: string }[] }
      | undefined;
    if (Array.isArray(data?.details)) {
      const fields: Record<string, string> = {};
      for (const detail of data.details) {
        if (detail.path) fields[detail.path] = detail.message;
      }
      return fields;
    }
  }
  return {};
}
