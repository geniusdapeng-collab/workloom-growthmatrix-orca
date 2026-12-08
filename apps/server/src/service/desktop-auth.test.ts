import { describe, expect, it } from "vitest";
import { fixtureMode } from "../fixture-mode.js";

describe("local authentication fixtures", () => {
  it("requires explicit development fixtures", () => {
    expect(fixtureMode({ NODE_ENV: "development" })).toBe(false);
    expect(fixtureMode({ NODE_ENV: "development", WORKLOOM_TEST_FIXTURES: "1" })).toBe(true);
  });

  it("rejects production and non-loopback listeners even with fixtures enabled", () => {
    const requested = { WORKLOOM_TEST_FIXTURES: "1" };
    expect(fixtureMode({ ...requested, NODE_ENV: "production" })).toBe(false);
    expect(fixtureMode({ ...requested, SERVER_HOST: "0.0.0.0" })).toBe(false);
  });
});
