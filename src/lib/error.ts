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
