export function getErrorMessage(error: unknown, fallback = "An unexpected error occurred."): string {
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null) {
    const err = error as {
      message?: unknown;
      response?: { data?: { message?: unknown } };
    };
    if (typeof err.response?.data?.message === "string" && err.response.data.message) {
      return err.response.data.message;
    }
    if (typeof err.message === "string" && err.message) {
      return err.message;
    }
  }
  return fallback;
}


type Translate = (key: string, fallback?: string) => string;

/**
 * Error text for the UI in the active language.
 * - No HTTP response (server down, CORS, offline) -> the translated network
 *   message instead of axios's raw "Network Error".
 * - Firebase "auth/..." errors never have a response, but only
 *   auth/network-request-failed is a connection problem -> the fallback.
 * - 401 -> session expired, except from the social sign-in request, where no
 *   session exists yet and the backend says why it refused; 5xx -> generic translated server error.
 * - Other 4xx -> the backend's own message (it explains what to fix), else the
 *   translated fallback.
 */
export function getLocalizedErrorMessage(
  error: unknown,
  t: Translate,
  fallbackKey: string,
  fallback: string,
): string {
  // fetch() rejects with a TypeError when the server can't be reached.
  if (error instanceof TypeError || (error instanceof Error && error.message === "Network request failed.")) {
    return t("networkErrorMessage", "Can't reach the PulmoAI server. Check your connection and try again.");
  }

  if (typeof error === "object" && error !== null) {
    const err = error as {
      isAxiosError?: boolean;
      code?: string;
      message?: string;
      config?: { url?: string };
      response?: { status?: number; data?: { message?: unknown } };
    };

    if (err.code?.startsWith("auth/") && err.code !== "auth/network-request-failed") {
      return t(fallbackKey, fallback);
    }

    const looksLikeHttpError = err.isAxiosError || "response" in err || "code" in err;
    if (looksLikeHttpError && !err.response) {
      if (err.code === "ERR_CANCELED") return t(fallbackKey, fallback);
      return t("networkErrorMessage", "Can't reach the PulmoAI server. Check your connection and try again.");
    }

    const status = err.response?.status ?? 0;
    if (status === 401 && !err.config?.url?.includes("/auth/social-sync")) {
      return t("sessionExpiredMessage", "Your session has expired. Please sign in again.");
    }
    if (status >= 500) {
      return t("serverErrorMessage", "The server ran into a problem. Please try again shortly.");
    }

    const serverMessage = err.response?.data?.message;
    if (typeof serverMessage === "string" && serverMessage.trim()) return serverMessage;
    if (Array.isArray(serverMessage) && typeof serverMessage[0] === "string") return serverMessage[0];
  }
  return t(fallbackKey, fallback);
}
