"use client";

import { ResetPasswordScreen, resetPasswordThemes } from "@/components/auth/ResetPasswordScreen";

export default function ResetPassword() {
  return <ResetPasswordScreen theme={resetPasswordThemes.patient} />;
}
