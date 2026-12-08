import { z } from "zod";

// Request bodies, validated on the API and reused for form checks in the app.

export const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name").max(50, "Name is too long"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z
    .string()
    .min(6, "Password must be at least 6 characters")
    .max(100, "Password is too long"),
  avatarLook: z.enum(["man", "woman"]).default("man"),
});
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const avatarSchema = z.object({
  avatarSeed: z
    .string()
    .regex(/^[A-Za-z0-9-]{4,64}$/, "That avatar is not valid. Try shuffling again"),
  avatarLook: z.enum(["man", "woman"]),
});
export type AvatarInput = z.infer<typeof avatarSchema>;

/** A phone signing up to receive push notifications. */
export const pushTokenSchema = z.object({
  // Issued by Expo's push service, e.g. ExponentPushToken[xxxxxxxx].
  token: z.string().regex(/^Expo(nent)?PushToken\[[A-Za-z0-9_-]+\]$/, "That is not a push token"),
});
export type PushTokenInput = z.infer<typeof pushTokenSchema>;

export const createTripSchema = z.object({
  name: z.string().trim().min(1, "Give the trip a name").max(60, "Name is too long"),
});
export type CreateTripInput = z.infer<typeof createTripSchema>;

/** The largest cover photo the API accepts, before base64 encoding. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export const tripPhotoSchema = z.object({
  /** A JPEG, base64-encoded. */
  imageBase64: z.string().min(1, "Pick a photo"),
});
export type TripPhotoInput = z.infer<typeof tripPhotoSchema>;

export const TRIP_CODE_LENGTH = 6;
/** The characters a trip code is made of. No 0/O or 1/I/L: codes get read out and typed. */
export const TRIP_CODE_ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

/**
 * Finds a trip code in whatever was pasted: the code alone, or the whole
 * invitation message a friend sent. Returns null when there is none.
 */
export function extractTripCode(text: string): string | null {
  const chars = `[${TRIP_CODE_ALPHABET}]{${TRIP_CODE_LENGTH}}`;
  // 1. A line that is nothing but the code, as in the invitation message.
  for (const line of text.split(/\r?\n/)) {
    const trimmed = line.trim().replace(/^[*`_~]+|[*`_~]+$/g, "").toUpperCase();
    if (new RegExp(`^${chars}$`).test(trimmed)) return trimmed;
  }
  // 2. The word straight after "code".
  const afterCode = text.match(new RegExp(`code\\W{0,3}(${chars})\\b`, "i"));
  if (afterCode?.[1]) return afterCode[1].toUpperCase();
  // 3. A six-character word in capitals (trip names are rarely all capitals).
  const capitals = text.match(new RegExp(`\\b(${chars})\\b`));
  return capitals?.[1] ?? null;
}

export const joinTripSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .length(TRIP_CODE_LENGTH, `The code is ${TRIP_CODE_LENGTH} characters`),
});
export type JoinTripInput = z.infer<typeof joinTripSchema>;

export const memberDecisionSchema = z.object({
  action: z.enum(["approve", "reject"]),
});
export type MemberDecisionInput = z.infer<typeof memberDecisionSchema>;

const expenseFieldsSchema = z.object({
  description: z
    .string()
    .trim()
    .min(1, "Say what it was for")
    .max(100, "Description is too long"),
  amountPaise: z
    .number()
    .int("Amount must be in whole paise")
    .positive("Enter an amount")
    .max(1_000_000_000, "Amount is too large"),
  payments: z
    .array(
      z.object({
        userId: z.string().uuid(),
        amountPaise: z
          .number()
          .int("Amounts must be in whole paise")
          .positive("Everyone who paid must have paid something"),
      }),
    )
    .min(1, "Pick who paid")
    .refine(
      (payments) => new Set(payments.map((p) => p.userId)).size === payments.length,
      "Each person can only be listed once as a payer",
    ),
  participantIds: z
    .array(z.string().uuid())
    .min(1, "Pick at least one person to split between")
    .refine((ids) => new Set(ids).size === ids.length, "Each person can only be picked once"),
  spentOn: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be YYYY-MM-DD")
    .optional(),
});
export const expenseInputSchema = expenseFieldsSchema.refine(
  (expense) => expense.payments.reduce((sum, p) => sum + p.amountPaise, 0) === expense.amountPaise,
  { message: "What people paid has to add up to the total", path: ["payments"] },
);
export type ExpenseInput = z.infer<typeof expenseInputSchema>;
