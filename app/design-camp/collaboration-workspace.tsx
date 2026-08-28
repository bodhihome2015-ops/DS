"use client";

import { FormEvent, useEffect, useState } from "react";
import {
  PROJECT_ACCESS_LEVELS,
  TEAM_ROLES,
  type CollaborationMember,
  type CollaborationSession,
  type ProjectAccessLevel,
  type TeamRole,
} from "@/app/lib/collaboration";

type CollaborationResponse = {
  session: CollaborationSession;
  members: CollaborationMember[];
};

const INITIAL_MEMBER = {
  email: "",
  displayName: "",
  role: "designer" as TeamRole,
  projectKey: "design-camp",
  accessLevel: "editor" as ProjectAccessLevel,
};

const ROLE_CAPABILITIES = [
  ["系统管理员", "全部", "全部", "全部", "可以"],
  ["项目经理", "授权项目", "可以", "可以", "项目内"],
  ["设计师", "授权项目", "可以", "可以", "不可以"],
  ["销售顾问", "授权项目", "可以", "本人提交", "不可以"],
  ["只读成员", "授权项目", "不可以", "不可以", "不可以"],
];

function roleLabel(role: TeamRole) {
  return TEAM_ROLES.find((option) => option.value === role)?.label ?? role;
}

function accessLabel(level: ProjectAccessLevel | null) {
  return PROJECT_ACCESS_LEVELS.find((option) => option.value === level)?.label ?? "全部项目";
}

async function getJson<T>(input: RequestInfo | URL, init?: RequestInit): Promise<T> {
  const response = await fetch(input, { cache: "no-store", ...init });
  const body = (await response.json().catch(() => ({}))) as T & { error?: string };
  if (!response.ok) throw new Error(body.error || `请求失败（${response.status}）`);
  return body;
}

export function CollaborationWorkspace() {
  const [data, setData] = useState<CollaborationResponse | null>(null);
  const [form, setForm] = useState(INITIAL_MEMBER);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    getJson<CollaborationResponse>("/api/collaboration")
      .then((result) => {
        if (active) setData(result);
      })
      .catch((loadError) => {
        if (active) setError(loadError instanceof Error ? loadError.message : "权限信息加载失败");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const refresh = async () => {
    setData(await getJson<CollaborationResponse>("/api/collaboration"));
  };

  const addMember = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await getJson<{ ok: true }>("/api/collaboration", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      await refresh();
      setForm(INITIAL_MEMBER);
      setMessage("成员角色已保存；还需在私有站点访问名单中添加同一邮箱。 ");
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "成员保存失败");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="camp-page camp-collaboration-page">
      <section className="camp-page-hero camp-page-hero--collaboration">
        <div><p className="camp-kicker">TEAM ACCESS / 团队协同</p><h1>资料集中上传，权限按成员与项目落到每一次操作</h1><p>私有站点控制谁能进入；系统角色继续控制进入后能看什么、能改什么、能否上传与删除。</p></div>
        <div className="camp-access-signal"><strong>2</strong><span>道权限闸门</span><small>站点准入 + 项目角色</small></div>
      </section>

      {loading ? <p className="camp-source-loading" role="status">正在读取成员与项目权限…</p> : null}
      {error ? <p className="camp-inline-error" role="alert">{error}</p> : null}
      {message ? <p className="camp-success" role="status">✓ {message}</p> : null}

      {data ? (
        <>
          <section className="camp-page-section camp-access-summary" aria-labelledby="access-summary-heading">
            <div className="camp-section-heading"><div><p className="camp-kicker">CURRENT SESSION / 当前身份</p><h2 id="access-summary-heading">{data.session.displayName}</h2></div><p>{data.session.email}</p></div>
            <dl><div><dt>系统角色</dt><dd>{roleLabel(data.session.role)}</dd></div><div><dt>授权项目</dt><dd>{data.session.role === "admin" ? "全部项目" : `${data.session.projects.length} 个`}</dd></div><div><dt>成员管理</dt><dd>{data.session.canManageMembers ? "可以" : "不可以"}</dd></div><div><dt>文件存储</dt><dd>R2 私有对象</dd></div></dl>
          </section>

          <section className="camp-page-section camp-section--paper" aria-labelledby="member-heading">
            <div className="camp-section-heading"><div><p className="camp-kicker">MEMBERS / 成员与项目</p><h2 id="member-heading">已配置成员</h2></div><p>“已绑定”表示该邮箱已用私有站点账号访问；“待绑定”表示角色已预设但尚未首次进入。</p></div>
            <div className="camp-table-scroll"><table className="camp-data-table"><thead><tr><th>成员</th><th>系统角色</th><th>项目</th><th>项目权限</th><th>账号状态</th></tr></thead><tbody>
              {data.members.map((member) => <tr key={`${member.id}-${member.projectKey ?? "all"}`}><td><strong>{member.displayName}</strong><small>{member.email}</small></td><td>{roleLabel(member.role)}</td><td>{member.projectKey ?? "全部项目"}</td><td>{accessLabel(member.accessLevel)}</td><td><span className="camp-status">{member.accountBound ? "已绑定" : "待绑定"}</span></td></tr>)}
            </tbody></table></div>
          </section>

          {data.session.canManageMembers ? (
            <section className="camp-form-panel camp-member-panel" aria-labelledby="member-form-heading">
              <div className="camp-section-heading"><div><p className="camp-kicker">ASSIGN ACCESS / 分配权限</p><h2 id="member-form-heading">添加或更新成员</h2></div><p>系统角色不会自动开放站点入口；保存后仍需由站点所有者把同一邮箱加入私有访问名单。</p></div>
              <form className="camp-task-form" onSubmit={addMember}>
                <label><span>成员邮箱 *</span><input required type="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} placeholder="name@company.com" /></label>
                <label><span>成员姓名</span><input value={form.displayName} onChange={(event) => setForm({ ...form, displayName: event.target.value })} placeholder="首次登录后会以账号姓名更新" /></label>
                <label><span>系统角色 *</span><select value={form.role} onChange={(event) => setForm({ ...form, role: event.target.value as TeamRole })}>{TEAM_ROLES.filter((option) => option.value !== "admin").map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                <label><span>项目 *</span><select value={form.projectKey} onChange={(event) => setForm({ ...form, projectKey: event.target.value })}><option value="design-camp">造境营 / 住宅产品研发</option><option value="business-operations">全链路业务管理</option></select></label>
                <label><span>项目权限 *</span><select value={form.accessLevel} onChange={(event) => setForm({ ...form, accessLevel: event.target.value as ProjectAccessLevel })}>{PROJECT_ACCESS_LEVELS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>
                <div className="camp-form-actions"><button className="camp-button" type="submit" disabled={saving}>{saving ? "正在保存…" : "保存成员权限"}</button></div>
              </form>
            </section>
          ) : null}

          <section className="camp-page-section" aria-labelledby="role-matrix-heading">
            <div className="camp-section-heading"><div><p className="camp-kicker">ROLE MATRIX / 权限矩阵</p><h2 id="role-matrix-heading">默认角色边界</h2></div><p>最终权限取“系统角色”和“项目权限”中较低的一档，避免越权。</p></div>
            <div className="camp-table-scroll"><table className="camp-data-table camp-role-matrix"><thead><tr><th>角色</th><th>查看</th><th>上传 / 新建</th><th>修改</th><th>删除 / 管理</th></tr></thead><tbody>{ROLE_CAPABILITIES.map((row) => <tr key={row[0]}>{row.map((cell) => <td key={cell}>{cell}</td>)}</tr>)}</tbody></table></div>
            <div className="camp-access-note"><strong>当前安全状态</strong><p>站点仍是仅所有者可访问，尚未开放任何团队邮箱。提供成员邮箱后，才能完成真正的多人进入与分权共享。</p></div>
          </section>
        </>
      ) : null}
    </div>
  );
}
