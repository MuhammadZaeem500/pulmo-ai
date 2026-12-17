import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Old verification path. Doctor and admin emails and any links sent before the
 * move still point here, so the query string (for example `?token=`) is kept
 * and forwarded to the new page.
 */
export default async function LegacyVerifyRedirect({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const query = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (typeof value === "string") {
      query.set(key, value);
    } else if (Array.isArray(value) && value.length > 0) {
      query.set(key, value[0]);
    }
  }

  const suffix = query.toString();
  redirect(`/auth/patient/verify-email${suffix ? `?${suffix}` : ""}`);
}
