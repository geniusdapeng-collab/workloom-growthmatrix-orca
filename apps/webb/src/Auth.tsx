import { useState } from "react";
import { AsyncState, Button, Card, Input } from "@workloom/ui";
import { enterGuest, savedWorkspace, setSession, trpc } from "./lib/trpc";
import { PRODUCT_NAME } from "./lib/product";
import { safeMessage } from "./lib/useResource";

export function Auth({ onReady }: { onReady: () => void }) {
  const [workspace, setWorkspace] = useState(savedWorkspace());
  const [mode, setMode] = useState<"password" | "code">("password");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState<"code" | "login" | "guest" | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function sendCode() {
    if (busy) return;
    setBusy("code"); setError(""); setNotice("");
    try {
      const result = await trpc.accounts.auth.requestCode.mutate({ channel: "phone", target: phone, purpose: "login" });
      if (!result.sent) {
        setSent(false);
        setError("验证码未发送，请检查手机号后重试。");
        return;
      }
      setSent(true);
      setNotice("验证码发送服务已确认受理，请查收后继续登录。");
      if (import.meta.env.DEV && result.devCode) setDevCode(result.devCode); else setDevCode("");
    } catch (cause) { setError(safeMessage(cause)); }
    finally { setBusy(null); }
  }

  async function login() {
    if (busy) return;
    setBusy("login"); setError(""); setNotice("");
    try {
      const destination = { workspaceSlug: workspace.trim(), device: "B 端移动客户端" };
      const result = mode === "password"
        ? await trpc.accounts.auth.loginWithPassword.mutate({ ...destination, email, password })
        : await trpc.accounts.auth.loginWithCode.mutate({ ...destination, phone, code });
      setSession({ accessToken: result.accessToken, refreshToken: result.refreshToken, workspaceSlug: destination.workspaceSlug });
      onReady();
    } catch (cause) { setError(safeMessage(cause)); }
    finally { setBusy(null); }
  }

  async function guest() {
    if (busy) return;
    setBusy("guest"); setError(""); setNotice("");
    try { await enterGuest(); onReady(); }
    catch (cause) { setError(safeMessage(cause)); }
    finally { setBusy(null); }
  }

  return (
    <main className="auth-page" data-workloom-client="b-mobile">
      <Card className="auth-card">
        <p className="eyebrow">B 端移动工作台</p>
        <h1>登录 {PRODUCT_NAME}</h1>
        <p className="muted">任务、夜班交接和经营结果会使用与 PC 相同的工作区数据。</p>
        <Input required label="工作区识别码" value={workspace} disabled={Boolean(busy)} onChange={(event) => setWorkspace(event.target.value)} autoComplete="organization" />
        <div className="inline-fields" role="group" aria-label="登录方式">
          <Button aria-pressed={mode === "password"} disabled={Boolean(busy)} onClick={() => setMode("password")}>邮箱密码</Button>
          <Button aria-pressed={mode === "code"} disabled={Boolean(busy)} onClick={() => setMode("code")}>手机验证码</Button>
        </div>
        {mode === "password" ? <>
          <Input required label="邮箱" type="email" value={email} disabled={Boolean(busy)} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
          <Input required label="密码" type="password" value={password} disabled={Boolean(busy)} onChange={(event) => setPassword(event.target.value)} autoComplete="current-password" />
        </> : <>
        <Input required label="手机号" value={phone} disabled={Boolean(busy)} onChange={(event) => setPhone(event.target.value)} inputMode="tel" autoComplete="tel" />
        <div className="inline-fields">
          <Input required label="验证码" value={code} disabled={Boolean(busy)} onChange={(event) => setCode(event.target.value)} inputMode="numeric" autoComplete="one-time-code" maxLength={6} />
          <Button onClick={() => void sendCode()} busy={busy === "code"} disabled={phone.length < 6 || Boolean(busy)}>{sent ? "重新发送" : "发送验证码"}</Button>
        </div>
        </>}
        {mode === "code" && devCode && <p className="dev-note">本机开发验证码：{devCode}</p>}
        {notice && <p className="status-strip" role="status">{notice}</p>}
        {error && <AsyncState status="error" title="登录未完成" description={error} />}
        <Button variant="primary" onClick={() => void login()} busy={busy === "login"} disabled={workspace.trim().length < 3 || Boolean(busy) || (mode === "code" ? code.length !== 6 || phone.length < 6 : !email.includes("@") || password.length < 6)}>登录工作区</Button>
        {import.meta.env.DEV && import.meta.env.VITE_WORKLOOM_TEST_FIXTURES === "1" && (
          <Button variant="quiet" onClick={() => void guest()} busy={busy === "guest"} disabled={Boolean(busy)}>体验只读示例</Button>
        )}
      </Card>
    </main>
  );
}
