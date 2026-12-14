import { cookies } from "next/headers";
import { getProfileByRole } from "./seed";
import type { StaffProfile, UserRole } from "./types";

export const ROLE_COOKIE_NAME = "kk_active_role";

const VALID_ROLES = new Set<UserRole>([
  "OWNER",
  "OPS_HEAD",
  "FINANCE_ADMIN",
  "SALES_B2B",
  "OPERATOR",
  "WAREHOUSE",
]);

export async function getActiveProfile(): Promise<StaffProfile> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(ROLE_COOKIE_NAME)?.value;
  if (raw && VALID_ROLES.has(raw as UserRole)) {
    return getProfileByRole(raw);
  }
  return getProfileByRole("OWNER");
}

export async function setActiveRoleCookie(role: UserRole): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(ROLE_COOKIE_NAME, role, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 7,
  });
}
