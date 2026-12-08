import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { basename, dirname, join } from "node:path";
import {
  hashPassword, loginWithPassword, newId, suggestedWorkspaceSlug, UnavailableSms,
} from "@workloom/base/accounts";
import {
  bundlesRoot, loadBundleUiProjection, loadVerifiedBundleManifest, provisionComposedWorkforce,
} from "@workloom/base/bundles";
import { parseSkillFrontmatter } from "@workloom/base/skills";
import { getOwnerPool } from "@workloom/db";
import { validateProjectionStructure } from "../service/active-bundle.js";
import { appendEventOn } from "../service/events.js";

const BUNDLE = "geo-growthmatrix";
const MEMBER = "MEM-001";
const AVAILABLE = "SELECT NOT EXISTS (SELECT 1 FROM workspaces UNION ALL SELECT 1 FROM accounts) AS available";

export interface OwnerInput {
  displayName: string;
  tenantName: string;
  workspaceName: string;
  email: string;
  password: string;
}

export class OwnerSetupUnavailable extends Error {}

export async function ownerSetupAvailable(): Promise<boolean> {
  return (await getOwnerPool().query<{ available: boolean }>(AVAILABLE)).rows[0]?.available === true;
}

async function loadCatalog() {
  const root = bundlesRoot();
  const projection = loadBundleUiProjection(BUNDLE, root);
  const invalid = validateProjectionStructure(projection, BUNDLE);
  if (invalid || !projection.sources) throw new Error(invalid ?? "组合行业包缺少来源");
  const { skillBindingsFor } = await import(new URL("../../../../scripts/skill-bindings.mts", import.meta.url).href) as {
    skillBindingsFor: (bundle: string, name: string) => string[] | null;
  };
  const skills = new Map<string, ReturnType<typeof parseSkillFrontmatter> & { bundleId: string; body: string }>();
  for (const source of projection.sources) {
    const bundleId = source.bundleId;
    const manifest = loadVerifiedBundleManifest(bundleId, root);
    if (manifest.integrity?.digest !== source.integrityDigest) {
      throw new Error("开通期间行业包摘要发生变化");
    }
    for (const asset of manifest.workloom.provides.skills) {
      const bytes = await readFile(join(root, bundleId, asset));
      if (createHash("sha256").update(bytes).digest("hex") !== manifest.integrity?.assets[asset]) {
        throw new Error("开通期间技能内容发生变化");
      }
      const body = bytes.toString("utf8");
      const skill = parseSkillFrontmatter(body);
      // The existing catalog uses its declared directory for legacy skills without frontmatter.
      const name = skill.name || basename(dirname(asset));
      skills.set(name, { ...skill, name, bundleId, body });
    }
  }
  return { root, projection, skills, skillBindingsFor };
}

export async function provisionOwner(input: OwnerInput, requestedSlug?: string) {
  const workspaceSlug = requestedSlug ?? suggestedWorkspaceSlug(input.workspaceName, "");
  if (!/^[a-z0-9][a-z0-9-]{2,39}$/.test(workspaceSlug)) {
    throw new OwnerSetupUnavailable("工作区识别码须为 3–40 位小写字母、数字或连字符。");
  }
  if (!await ownerSetupAvailable()) throw new OwnerSetupUnavailable("本实例已有管理员或工作区，请登录已有账号。");
  const { root, projection, skills, skillBindingsFor } = await loadCatalog();
  const tenantId = newId("tenant");
  const workspaceId = newId("ws");
  const accountId = newId("acc");
  const installId = newId("bi");
  const scope = { tenantId, workspaceId };
  const client = await getOwnerPool().connect();
  try {
    await client.query("BEGIN");
    await client.query("LOCK TABLE accounts, tenants, workspaces IN SHARE ROW EXCLUSIVE MODE");
    if (!(await client.query<{ available: boolean }>(AVAILABLE)).rows[0]?.available) {
      throw new OwnerSetupUnavailable("本实例已有管理员或工作区，请登录已有账号。");
    }
    const q = (sql: string, params?: unknown[]) => client.query(sql, params);
    await q("SELECT set_config('app.tenant_id',$1,true),set_config('app.workspace_id',$2,true)", [tenantId, workspaceId]);
    await q("INSERT INTO accounts (id,email,display_name,password_hash) VALUES ($1,$2,$3,$4)",
      [accountId, input.email, input.displayName, hashPassword(input.password)]);
    await q("INSERT INTO tenants (id,name,plan) VALUES ($1,$2,'pro')", [tenantId, input.tenantName]);
    await q(`INSERT INTO workspaces (id,tenant_id,name,slug,industry,bundle_id,is_example)
       VALUES ($1,$2,$3,$4,$5,$5,false)`, [workspaceId, tenantId, input.workspaceName, workspaceSlug, BUNDLE]);
    await q(`INSERT INTO members (id,workspace_id,member_no,name,role,account_id,status)
       VALUES ($1,$2,$3,$4,'owner',$5,'active')`, [newId("mem"), workspaceId, MEMBER, input.displayName, accountId]);
    await q(`INSERT INTO profiles (workspace_id,tenant_id,industry,archive)
       VALUES ($1,$2,$3,$4)`, [workspaceId, tenantId, BUNDLE, JSON.stringify({ entity_name: input.workspaceName, dataMode: "real" })]);

    const composition = await provisionComposedWorkforce({ query: q }, scope, BUNDLE, MEMBER, root, { manageTransaction: false });
    const skillIds: string[] = [];
    for (const skill of skills.values()) {
      const id = `skill-${skill.name}`;
      const bindings = JSON.stringify(skillBindingsFor(skill.bundleId, skill.name) ?? []);
      await q(`INSERT INTO skills (id,level,bundle,name,version,description,body,fence_bindings)
        VALUES ($1,'official',$2,$3,$4,$5,$6,$7) ON CONFLICT (id) DO NOTHING`,
      [id, skill.bundleId, skill.name, skill.version, skill.description, skill.body, bindings]);
      await q(`INSERT INTO skill_installs (skill_id,workspace_id,installed_by,fence_bindings_snapshot,installed_version)
        SELECT id,$2,$3,fence_bindings,version FROM skills WHERE id=$1`, [id, workspaceId, MEMBER]);
      skillIds.push(id);
    }
    const presets = await client.query<{ id: string }>("SELECT id FROM agents WHERE workspace_id=$1 ORDER BY id", [workspaceId]);
    const fences = await client.query<{ id: string }>("SELECT id FROM fence_rules WHERE workspace_id=$1 ORDER BY id", [workspaceId]);
    await q(`INSERT INTO bundle_installs (id,workspace_id,bundle_id,assets,status,activated_at)
       VALUES ($1,$2,$3,$4,'active',now())`, [installId, workspaceId, BUNDLE, JSON.stringify({
      manifestDigest: projection.integrityDigest, sources: projection.sources,
      preset_ids: presets.rows.map(({ id }) => id), fence_rule_ids: fences.rows.map(({ id }) => id), skill_ids: skillIds,
    })]);
    await appendEventOn(client, scope, { id: MEMBER, type: "human" }, {
      objectType: "bundle_install", objectId: installId, action: "orca.workspace.provisioned",
      after: { bundleId: BUNDLE, digest: projection.integrityDigest, bundles: composition.bundleIds,
        roles: composition.rosterSize, fences: composition.fenceRules, skills: skillIds.length },
    });
    const session = requestedSlug === undefined
      ? await loginWithPassword({ q, sms: new UnavailableSms() }, { email: input.email, password: input.password, workspaceSlug })
      : undefined;
    await client.query("COMMIT");
    return { workspaceSlug, ...(session ? { accessToken: session.accessToken, refreshToken: session.refreshToken } : {}) };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => console.error("[orca-owner] 数据库未确认回滚"));
    throw error;
  } finally {
    client.release();
  }
}
