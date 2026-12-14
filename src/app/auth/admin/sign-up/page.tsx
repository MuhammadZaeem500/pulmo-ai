import { notFound } from "next/navigation";
import AdminSignUpForm from "./AdminSignUpForm";

/**
 * Developer-only admin registration. Hidden (404) unless
 * NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP=true. This only hides the page: the backend
 * independently requires ENABLE_ADMIN_SIGNUP=true plus a valid
 * x-admin-bootstrap-key, so the API stays closed even if the page is exposed.
 */
export const dynamic = "force-dynamic";

export default function AdminSignUpPage() {
  if (process.env.NEXT_PUBLIC_ENABLE_ADMIN_SIGNUP !== "true") {
    notFound();
  }

  return <AdminSignUpForm />;
}
