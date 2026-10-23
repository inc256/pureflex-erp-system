import { z } from "zod";

/** Strong password rule shared by setup, invitation acceptance and password reset. */
export const strongPassword = z
  .string()
  .min(10, "Use at least 10 characters")
  .regex(/[a-z]/, "Include a lowercase letter")
  .regex(/[A-Z]/, "Include an uppercase letter")
  .regex(/[0-9]/, "Include a number");

export function passwordIssues(value: string): string[] {
  const result = strongPassword.safeParse(value);
  return result.success ? [] : result.error.issues.map((i) => i.message);
}
