import { Share } from "react-native";
import type { StaffMember } from "../types";

const SALES_PAGE_URL = "https://fideantech.com/finpa-business/";
const APK_URL = "https://finpa-business.fideantech.com/apk/FINPA-Business-v1.0.5.apk";

export function formatStaffInviteShareMessage(member: StaffMember) {
  const nameLine = member.display_name ? `${member.display_name},` : "Hello,";
  return [
    nameLine,
    "",
    "You have been invited to FINPA Business.",
    `Role: ${member.role}`,
    `Invite code: ${member.invite_code}`,
    "",
    "How to join:",
    "1. Open the FINPA Business page:",
    SALES_PAGE_URL,
    "2. Download/install the current APK:",
    APK_URL,
    `3. Sign up or log in with this email: ${member.email}`,
    "4. Go to User & Staff access and enter the invite code exactly as shown.",
  ].join("\n");
}

export async function shareStaffInvite(member: StaffMember) {
  await Share.share({
    title: "FINPA Business staff invite",
    message: formatStaffInviteShareMessage(member),
  });
}
