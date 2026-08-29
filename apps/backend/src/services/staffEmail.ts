import type { StaffMember } from "../types/business";

const DEFAULT_STAFF_INVITE_EMAIL_URL = "https://fideantech.com/finpa-business-staff-invite-email.php";
const DEFAULT_SALES_PAGE_URL = "https://fideantech.com/finpa-business/";
const DEFAULT_APK_URL = "https://finpa-business.fideantech.com/apk/FINPA-Business-v1.0.10.apk";

export type StaffInviteEmailInput = {
  staff: StaffMember;
  businessName?: string | null;
  ownerEmail?: string | null;
};

export async function deliverStaffInviteEmail({
  staff,
  businessName,
  ownerEmail,
}: StaffInviteEmailInput): Promise<"sent" | "pending" | "failed"> {
  const webhookUrl = process.env.FINPA_STAFF_INVITE_EMAIL_WEBHOOK_URL || DEFAULT_STAFF_INVITE_EMAIL_URL;
  if (!webhookUrl) return "pending";

  try {
    const emailSecret = process.env.FINPA_STAFF_INVITE_EMAIL_WEBHOOK_SECRET || process.env.FINPA_PIN_EMAIL_WEBHOOK_SECRET;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (emailSecret) headers["x-finpa-email-secret"] = emailSecret;

    const res = await fetch(webhookUrl, {
      method: "POST",
      headers,
      body: JSON.stringify({
        product: "finpa-business",
        event: "staff_invite",
        to: staff.email,
        staff_email: staff.email,
        staff_name: staff.display_name,
        staff_role: staff.role,
        invite_code: staff.invite_code,
        business_name: businessName || "your business",
        owner_email: ownerEmail || undefined,
        confirmation_url: process.env.FINPA_BUSINESS_SALES_PAGE_URL || DEFAULT_SALES_PAGE_URL,
        apk_download_url: process.env.FINPA_BUSINESS_APK_URL || DEFAULT_APK_URL,
        webhook_secret: emailSecret || undefined,
      }),
    });

    if (!res.ok) return "failed";
    const body = (await res.json().catch(() => ({}))) as { ok?: boolean; sent?: boolean };
    if (body.ok === false) return "failed";
    return body.sent === false ? "failed" : "sent";
  } catch (err) {
    console.error("FINPA Business staff invite email failed", err);
    return "failed";
  }
}
