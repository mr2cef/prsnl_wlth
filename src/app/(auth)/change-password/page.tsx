import { PasswordChangeDialog } from "@/components/password-change-dialog";
import { requirePasswordChange } from "@/lib/session";

// After the change the dialog refreshes the page, which then redirects to the dashboard
export default async function ChangePasswordPage() {
  await requirePasswordChange();
  return <PasswordChangeDialog required />;
}
