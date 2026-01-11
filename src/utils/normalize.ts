export function normalizeUsernameForFilename(input: string) {
  return (
    input
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\/(www\.)?instagram\.com\//, "")
      .replace(/\/.*$/, "")
      .replace(/\./g, "_")
      .replace(/[^a-z0-9_]/g, "") || "unknown_user"
  );
}
