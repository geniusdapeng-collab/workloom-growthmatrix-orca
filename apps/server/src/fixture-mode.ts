/** Deterministic UI fixtures are available only to local development and test processes. */
export function fixtureMode(env = process.env): boolean {
  const host = env.SERVER_HOST?.trim() || "127.0.0.1";
  return env.NODE_ENV !== "production"
    && ["127.0.0.1", "localhost", "::1"].includes(host)
    && (env.NODE_ENV === "test" || env.WORKLOOM_TEST_FIXTURES === "1");
}
