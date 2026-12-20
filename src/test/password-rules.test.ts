import { describe, expect, it } from "vitest";
import { passwordMeetsRules, passwordRuleStatus } from "@/lib/password-rules";

describe("primary password rules", () => {
  it("requires at least 8 characters", () => {
    expect(passwordMeetsRules("Aa1!xyz")).toBe(false);
    expect(passwordMeetsRules("Aa1!xyz8")).toBe(true);
  });

  it("requires an uppercase letter", () => {
    expect(passwordMeetsRules("aa1!xyz8")).toBe(false);
  });

  it("requires a lowercase letter", () => {
    expect(passwordMeetsRules("AA1!XYZ8")).toBe(false);
  });

  it("requires a number", () => {
    expect(passwordMeetsRules("Aaa!xyzw")).toBe(false);
  });

  it("requires a non-whitespace special character", () => {
    expect(passwordMeetsRules("Aa12xyz8")).toBe(false);
    expect(passwordMeetsRules("Aa12 xyz")).toBe(false);
    expect(passwordMeetsRules("Aa1!xyz8")).toBe(true);
  });

  it("reports every rule independently for the live checklist", () => {
    const status = passwordRuleStatus("Aa1!xyz8");
    expect(status).toHaveLength(5);
    expect(status.every((rule) => rule.met)).toBe(true);
  });
});
