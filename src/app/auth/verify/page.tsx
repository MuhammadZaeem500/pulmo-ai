import { redirect } from "next/navigation";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/**
 * Target of the emailed verification links. The `role` parameter picks the
 * portal; links without it go to the patient page. The rest of the query string
 * (for example `?token=`) is kept.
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

  const role = query.get("role");
  query.delete("role");
  const portal = role === "admin" || role === "doctor" ? role : "patient";

  const suffix = query.toString();
  redirect(`/auth/${portal}/verify-email${suffix ? `?${suffix}` : ""}`);
}
