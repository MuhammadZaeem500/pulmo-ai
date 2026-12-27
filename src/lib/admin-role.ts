/**
 * Maps the role values stored by the backend (from the sign-up select, or the
 * legacy "Super Admin" default) to a readable label.
 */
export function formatAdminRole(
  role: string | null | undefined,
  t: (key: string, fallback?: string) => string,
): string {
  const value = (role ?? "").trim();
  const key = value.toLowerCase().replace(/[\s_]+/g, "-");

  if (
    key === "super-admin" ||
    key === "super-administrator" ||
    key === "super-adminstrator"
  ) {
    return t("superAdministrator", "Super Administrator");
  }
  if (key === "clinical-admin" || key === "clinical-administrator") {
    return t("clinicalAdministrator", "Clinical Administrator");
  }
  if (
    key === "it-security" ||
    key === "it-&-security-administrator" ||
    key === "it-&-security-admin" ||
    key === "it-security-administrator" ||
    key === "it-security-admin"
  ) {
    return t("itSecurityAdministrator", "IT & Security Administrator");
  }
  if (!value) {
    return t("superAdmin", "Super Admin");
  }
  return value;
}
