import type { StaffContext } from "../types";

export function businessRole(staffContext: StaffContext | null | undefined) {
  return staffContext?.role ?? "owner";
}

export function canRecordBusiness(staffContext: StaffContext | null | undefined) {
  return ["owner", "manager", "cashier"].includes(businessRole(staffContext));
}

export function canManageBusinessRecords(staffContext: StaffContext | null | undefined) {
  return ["owner", "manager"].includes(businessRole(staffContext));
}

export function canViewReports(staffContext: StaffContext | null | undefined) {
  return ["owner", "manager", "viewer"].includes(businessRole(staffContext));
}

export function isOwnerRole(staffContext: StaffContext | null | undefined) {
  return businessRole(staffContext) === "owner";
}

export function roleLabel(staffContext: StaffContext | null | undefined) {
  const role = businessRole(staffContext);
  return role === "owner" ? "Business Owner" : role.charAt(0).toUpperCase() + role.slice(1);
}
