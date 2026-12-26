import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readingCoverFor } from "./reading-covers";
import covers from "./reading-cover-files.json";

describe("Reading passage artwork", () => {
  it("reserves book covers for known individual Reading passages", () => {
    const [id, cover] = Object.entries(covers)[0];
    expect(readingCoverFor("reading", "single", id)).toBe(cover);
    expect(readingCoverFor("reading", "full", id)).toBeUndefined();
    expect(readingCoverFor("listening", "single", id)).toBeUndefined();
    expect(readingCoverFor("listening", "full", id)).toBeUndefined();
    expect(readingCoverFor("reading", "single", "new-upload")).toBeUndefined();
  });

  it("ships one distinct WebP file per entry", () => {
    const files = readdirSync(join(process.cwd(), "public", "reading-books"));
    const expected = Object.values(covers).map((slug) => slug + ".webp");
    expect(new Set(expected).size).toBe(expected.length);
    expect(files.filter((name) => name.endsWith(".webp")).sort()).toEqual(expected.sort());
  });
});
