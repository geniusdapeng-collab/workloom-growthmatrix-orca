import { closeAllPools } from "@workloom/db";
import { OwnerSetupUnavailable, provisionOwner } from "../apps/server/src/orca/owner.js";

const [slug, email, name] = process.argv.slice(2);
const password = process.env.WORKLOOM_ORCA_OWNER_PASSWORD;
if (
  process.argv.length !== 5 || !/^[a-z0-9][a-z0-9-]{2,39}$/.test(slug ?? "")
  || !email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  || !name?.trim() || name.trim().length > 100 || !password || password.length < 12 || password.length > 128
  || !process.env.DATABASE_URL
) {
  console.error("用法：pnpm orca:owner <工作区识别码> <管理员邮箱> <工作区名称>。请设置 DATABASE_URL 和 WORKLOOM_ORCA_OWNER_PASSWORD（12–128 字符）。");
  process.exit(1);
}
try {
  const { workspaceSlug } = await provisionOwner({
    email: email.toLowerCase(), displayName: name.trim().slice(0, 50), tenantName: name.trim(), workspaceName: name.trim(), password,
  }, slug);
  console.log(`工作区 ${workspaceSlug} 已开通。请使用管理员邮箱登录。`);
} catch (error) {
  console.error(error instanceof OwnerSetupUnavailable ? error.message : "开通失败，请核对数据库迁移和组合行业包。");
  process.exitCode = 1;
} finally {
  await closeAllPools();
}
