export const MAX_ACCESS_NOTE_LENGTH = 500;

/** Trimmed admin note for granting or revoking access; null when missing, blank or too long. */
export const readAccessNote = (value: unknown): string | null => {
  if (typeof value !== "string") return null;
  const note = value.trim();
  return note && note.length <= MAX_ACCESS_NOTE_LENGTH ? note : null;
};

export const ACCESS_NOTE_REQUIRED_MESSAGE = `A note of up to ${MAX_ACCESS_NOTE_LENGTH} characters is required`;
