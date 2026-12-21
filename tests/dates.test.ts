import { describe, expect, it } from "vitest";
import { daysBetween, isIsoDate, todayUtc } from "../convex/lib/dates";

describe("date helpers", () => {
  it("validates real calendar dates only", () => {
    expect(isIsoDate("2026-12-21")).toBe(true);
    expect(isIsoDate("2026-02-30")).toBe(false);
    expect(isIsoDate("21/12/2026")).toBe(false);
  });
  it("counts whole days", () => {
    expect(daysBetween("2026-12-20", "2026-12-23")).toBe(3);
  });
  it("formats today in UTC", () => {
    expect(todayUtc(Date.UTC(2026, 11, 21, 23, 59))).toBe("2026-12-21");
  });
});
