"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ManufacturingApp } from "@/app/components/manufacturing-app";

type SessionState = { authenticated: boolean };

export default function OperationsPage() {
  const [session, setSession] = useState<SessionState | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/session", { cache: "no-store" })
      .then(async (response) => response.json() as Promise<SessionState>)
      .then((nextSession) => { if (active) setSession(nextSession); })
      .catch(() => { if (active) setSession({ authenticated: false }); });
    return () => { active = false; };
  }, []);

  if (session === null) return <main className="operations-gate"><p role="status">正在验证内部身份…</p></main>;
  if (!session.authenticated) {
    return <main className="operations-gate"><div><span>BD</span><p className="camp-kicker">INTERNAL OPERATIONS / 内部管理</p><h1>此页面仅向已授权成员开放</h1><p>公开访客不会看到客户、项目、上传资料或协同工作区。</p><Link className="camp-button" href="/design-camp">返回标准住宅展示</Link></div></main>;
  }
  return <ManufacturingApp />;
}
