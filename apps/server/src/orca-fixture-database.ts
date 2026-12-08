/** Allow the historical synthetic business fixtures only in an explicit local test database. */
export function requireDisposableFixtureDatabase() {
  if (process.env.WORKLOOM_TEST_FIXTURES !== "1" || process.env.NODE_ENV === "production") {
    throw new Error("业务夹具需要显式开启 WORKLOOM_TEST_FIXTURES=1。");
  }
  const keys = ["DATABASE_URL", "DATABASE_APP_URL", "DATABASE_GATEWAY_URL"];
  const targets = keys.map((key) => {
    const value = process.env[key];
    if (!value) throw new Error(`${key} 必须指向独立测试库。`);
    const url = new URL(value);
    if (!["postgres:", "postgresql:"].includes(url.protocol) ||
        !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
        !/^\/workloom_growthmatrix_orca_test_[a-z0-9_]+$/.test(url.pathname)) {
      throw new Error(`${key} 必须指向回环地址的 workloom_growthmatrix_orca_test_* 测试库。`);
    }
    return `${url.hostname}:${url.port || "5432"}${url.pathname}`;
  });
  if (new Set(targets).size !== 1) throw new Error("测试数据库角色必须指向同一个隔离库。");
}
