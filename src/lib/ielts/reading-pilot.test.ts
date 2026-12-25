import { afterEach, describe, expect, it, vi } from "vitest";
import { enhanceReading, readingPilot } from "./reading-pilot";

const paper = "535d54e7-440f-4510-8308-538fd2d1c54a";
afterEach(() => vi.unstubAllEnvs());

describe("Reading submission pilot", () => {
  it("only activates on the designated preview and can be switched off", () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "dev");
    vi.stubEnv("READING_PILOT", "on");
    expect(readingPilot(paper)).toBe(true);
    expect(readingPilot(null)).toBe(false);
    expect(readingPilot("another-test")).toBe(false);
    vi.stubEnv("READING_PILOT", "off");
    expect(readingPilot(paper)).toBe(false);
    vi.stubEnv("READING_PILOT", "on");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(readingPilot(paper)).toBe(false);
    vi.stubEnv("VERCEL_ENV", "preview");
    vi.stubEnv("VERCEL_GIT_COMMIT_REF", "main");
    expect(readingPilot(paper)).toBe(false);
  });

  it("preserves the original markup, skips unknown papers and never adds a grading transport", () => {
    const body = '<body><div id="reviewOverlay"><div id="reviewQuestionGrid"></div><button id="reviewSubmit"></button></div><div id="submissionModal"><div id="userScore"></div></div>';
    expect(enhanceReading(body)).toBe(body);
    expect(enhanceReading("<body></body>")).toBe("<body></body>");
    const enhanced = enhanceReading(body + "</body>");
    expect(enhanced.startsWith(body)).toBe(true);
    expect(enhanced).toContain("Ready to submit?");
    expect(enhanced).not.toMatch(/postMessage|fetch\(|test-key|localStorage/);
    expect(enhanceReading(enhanced)).toBe(enhanced);
  });
});
