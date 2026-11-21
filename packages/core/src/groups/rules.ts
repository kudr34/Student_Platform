import { z } from "zod";

export const groupIdSchema = z.uuid();
export const inviteTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/);

export const createGroupSchema = z.object({
  name: z.string().trim().min(1, "Введите название группы.").max(120, "Название должно быть не длиннее 120 символов."),
  timezone: z.string().trim().transform((value) => value.toLowerCase() === "москва" ? "Europe/Moscow" : value).refine((value) => {
    if (!/^[A-Za-z][A-Za-z0-9_+/-]{0,63}$/.test(value)) return false;
    try {
      new Intl.DateTimeFormat("ru", { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, "Введите «Москва» или название часового пояса IANA."),
});

export function canManageInvites(role: "owner" | "student" | undefined) {
  return role === "owner";
}

export function inviteStatus(invite: { expiresAt: Date; revokedAt: Date | null }, now = new Date()) {
  if (invite.revokedAt) return "revoked";
  return invite.expiresAt <= now ? "expired" : "active";
}

export function inviteReturnPath(value: unknown) {
  if (typeof value !== "string" || !value.startsWith("/invite/")) return "/";
  return inviteTokenSchema.safeParse(value.slice("/invite/".length)).success ? value : "/";
}
