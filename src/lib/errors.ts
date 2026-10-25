/** Convert backend/database errors into safe, readable messages. */
export function errorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  if (!error) return fallback;
  const raw =
    typeof error === "string"
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === "object" && error && "message" in error
          ? String((error as { message: unknown }).message)
          : "";
  if (!raw) return fallback;
  if (/duplicate key value/i.test(raw)) return "A record with these details already exists.";
  if (/row-level security|permission denied/i.test(raw))
    return "You do not have permission to perform this action.";
  if (/violates foreign key/i.test(raw))
    return "This record is linked to other records and cannot be changed this way.";
  if (/JWT|Unauthorized/i.test(raw)) return "Your session has expired. Please sign in again.";
  if (/Failed to fetch|NetworkError/i.test(raw))
    return "Could not reach the server. Check your connection and try again.";
  return raw.replace(/^COMPLETION_BLOCKED:\s*/, "");
}

export class ConflictError extends Error {
  constructor() {
    super(
      "This record was changed by someone else while you were editing. Reload it to see the latest version, then reapply your changes.",
    );
    this.name = "ConflictError";
  }
}
