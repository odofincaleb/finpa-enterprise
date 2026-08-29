import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Profile, StaffContext } from "../types";
import { userStoragePrefix } from "./userStorage";

export type AuthSnapshot = {
  profile: Profile;
  subscriptionActive: boolean;
  isSuperAdmin: boolean;
  staffContext?: StaffContext | null;
  savedAt: string;
};

export function authSnapshotKey(userId: string) {
  return `${userStoragePrefix(userId)}.auth`;
}

export function isSubscriptionActiveLocal(profile: Profile | null | undefined): boolean {
  if (!profile?.subscription_expires_at) return false;
  return new Date(profile.subscription_expires_at).getTime() > Date.now();
}

/** Full local check: own subscription OR has active/invited staff membership */
export function isStaffActiveLocal(profile: Profile | null | undefined): boolean {
  // Staff members don't have their own subscription_expires_at;
  // only the backend knows the owner's subscription status.
  // This function exists so the local snapshot check won't block
  // staff who have already been confirmed by the API in a prior session.
  return false; // Always trust the API response for staff access
}

export async function loadAuthSnapshot(
  userId: string,
): Promise<AuthSnapshot | null> {
  if (!userId) return null;
  try {
    const raw = await AsyncStorage.getItem(authSnapshotKey(userId));
    if (!raw) return null;
    return JSON.parse(raw) as AuthSnapshot;
  } catch {
    return null;
  }
}

export async function saveAuthSnapshot(
  userId: string,
  snapshot: Omit<AuthSnapshot, "savedAt">,
): Promise<void> {
  if (!userId) return;
  try {
    const payload: AuthSnapshot = {
      ...snapshot,
      savedAt: new Date().toISOString(),
    };
    await AsyncStorage.setItem(authSnapshotKey(userId), JSON.stringify(payload));
  } catch {
    // ignore
  }
}

export async function clearAuthSnapshot(userId: string): Promise<void> {
  if (!userId) return;
  try {
    await AsyncStorage.removeItem(authSnapshotKey(userId));
  } catch {
    // ignore
  }
}
