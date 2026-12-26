import covers from "./reading-cover-files.json";

// Tie artwork to stable IDs so a changed title or slug keeps the original cover.
const byId = new Map(Object.entries(covers));

export function readingCoverFor(skill: "reading" | "listening", kind: "single" | "full", id: string) {
  if (skill !== "reading") return undefined;
  return kind === "full" ? "full-test-hardcover" : byId.get(id);
}
