import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fullReadingNumbers, readingCoverFor } from "./reading-covers";
import covers from "./reading-cover-files.json";

describe("Reading artwork", () => {
  it("uses one hardcover for all full Reading tests and individual covers for passages", () => {
    const [id, cover] = Object.entries(covers)[0];
    expect(readingCoverFor("reading", "single", id)).toBe(cover);
    expect(readingCoverFor("reading", "full", id)).toBe("full-test-hardcover");
    expect(readingCoverFor("reading", "full", "future-test")).toBe("full-test-hardcover");
    expect(readingCoverFor("listening", "single", id)).toBeUndefined();
    expect(readingCoverFor("listening", "full", id)).toBeUndefined();
    expect(readingCoverFor("reading", "single", "new-upload")).toBeUndefined();
  });

  it("gives each full Reading test one unique catalogue number", () => {
    const numbers = Object.values(fullReadingNumbers).sort((a, b) => a - b);
    expect(numbers).toEqual(Array.from({ length: 22 }, (_, i) => i + 1));
    expect(Object.keys(fullReadingNumbers).some((id) => id in covers)).toBe(false);
  });

  it("ships one distinct WebP file per entry", () => {
    const files = readdirSync(join(process.cwd(), "public", "reading-books"));
    const expected = Object.values(covers).map((slug) => slug + ".webp");
    expected.push("full-test-hardcover.webp");
    expect(new Set(expected).size).toBe(expected.length);
    expect(files.filter((name) => name.endsWith(".webp")).sort()).toEqual(expected.sort());
  });
});
