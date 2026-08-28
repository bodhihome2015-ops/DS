"use client";

import type { CampView } from "./types";

type ReleaseReadinessProps = { onNavigate: (view: CampView) => void };

const SYSTEM_GATES = [
  ["私有身份识别", "已完成", "使用私有 Sites 登录身份，不自建密码系统"],
  ["项目权限", "已完成", "管理员 / 项目经理 / 设计师 / 销售 / 只读五类角色"],
  ["资料上传", "已完成", "文件进入 R2，文件归属、项目与可见性进入 D1"],
  ["越权保护", "已完成", "读取、上传、修改、删除均由服务端再次校验"],
  ["数据迁移", "已完成", "成员、项目授权、文件元数据与业务记录已有迁移"],
  ["正式环境联调", "发布后核验", "需在私有正式地址完成首次登录、上传、下载与角色实测"],
] as const;

const CONTENT_GATES = [
  ["成果 1｜高频宅基地 TOP", "未满足", "需要历史客户宅基地明细、样本数、频次与占比"],
  ["成果 2｜母版任务卡", "未冻结", "需要确认规格、家庭模型、风格、主设计师与协同人"],
  ["成果 3｜12 页销售提案", "缺专业内容", "需要正式平面、外观、核心空间图、设计说明与 3D"],
  ["成果 4｜版式规范", "待评审", "需要老板集中评审并冻结版本、用语与图片标准"],
  ["成果 5–6｜排产台账", "待分配", "需要真实成员、负责人、计划日期与下一批产品编号"],
  ["商务与服务口径", "待确认", "需要正式价格边界、工期条件、服务范围、质保与免责声明"],
] as const;

const RELEASE_LEVELS = [
  { level: "01", name: "私有内部试用", status: "可以发布", detail: "老板与核心团队录入资料、跑任务、生成提案底稿。所有草案只在内部可见。", tone: "ready" },
  { level: "02", name: "多人协同使用", status: "需成员名单", detail: "提供成员邮箱、姓名、角色和项目范围后，开放私有站点准入并完成双账号越权测试。", tone: "waiting" },
  { level: "03", name: "客户正式展示", status: "暂不可发布", detail: "至少需要 1 套冻结产品和完整销售素材；当前候选母版不能作为正式户型销售。", tone: "blocked" },
] as const;

export function ReleaseReadiness({ onNavigate }: ReleaseReadinessProps) {
  return (
    <div className="camp-page camp-release-page">
      <section className="camp-page-hero camp-page-hero--release">
        <div><p className="camp-kicker">RELEASE CONTROL / 发布中心</p><h1>系统可以先内部使用，业务成果未冻结前不对客户冒充成品</h1><p>这里把“程序是否能工作”和“业务内容是否可对外”分开验收，所有阻塞项都有责任来源。</p></div>
        <div className="camp-release-score"><strong>1 / 3</strong><span>发布层级已满足</span><small>当前建议：私有内部试用</small></div>
      </section>

      <section className="camp-page-section" aria-labelledby="release-levels-heading">
        <div className="camp-section-heading"><div><p className="camp-kicker">RELEASE LEVELS / 发布层级</p><h2 id="release-levels-heading">现在能发布到哪一步</h2></div><p>内部试用、团队协同和客户展示不是同一个验收标准。</p></div>
        <div className="camp-release-levels">{RELEASE_LEVELS.map((item) => <article className={`camp-release-level camp-release-level--${item.tone}`} key={item.level}><span>{item.level}</span><small>{item.status}</small><h3>{item.name}</h3><p>{item.detail}</p></article>)}</div>
      </section>

      <section className="camp-page-section camp-section--paper camp-release-columns">
        <article aria-labelledby="system-gates-heading"><div className="camp-section-heading"><div><p className="camp-kicker">SYSTEM GATES / 系统门槛</p><h2 id="system-gates-heading">软件与数据安全</h2></div></div><ul className="camp-release-checks">{SYSTEM_GATES.map(([title, status, detail]) => <li key={title}><span aria-hidden="true">{status === "已完成" ? "✓" : "○"}</span><div><strong>{title}</strong><p>{detail}</p></div><small>{status}</small></li>)}</ul></article>
        <article aria-labelledby="content-gates-heading"><div className="camp-section-heading"><div><p className="camp-kicker">CONTENT GATES / 内容门槛</p><h2 id="content-gates-heading">正式对客资料</h2></div></div><ul className="camp-release-checks camp-release-checks--blocked">{CONTENT_GATES.map(([title, status, detail]) => <li key={title}><span aria-hidden="true">!</span><div><strong>{title}</strong><p>{detail}</p></div><small>{status}</small></li>)}</ul></article>
      </section>

      <section className="camp-page-section camp-release-actions" aria-labelledby="release-next-heading">
        <div><p className="camp-kicker">NEXT INPUTS / 下一步资料</p><h2 id="release-next-heading">按这个顺序补，最短路径形成第一套正式产品</h2><ol><li>历史客户宅基地 Excel / 表格，至少包含面宽、进深、层数、家庭人数和地区。</li><li>确定首套母版负责人，并提供可用 CAD、尺寸平面、效果图或 SketchUp 模型。</li><li>提供团队成员邮箱、角色和负责项目，用于正式多人权限配置。</li><li>确认价格、工期、交付、质保、可调整项及不得承诺的边界。</li></ol></div>
        <div><button className="camp-button" type="button" onClick={() => onNavigate("outcomes")}>打开成果 1–6</button><button className="camp-button camp-button--quiet" type="button" onClick={() => onNavigate("collaboration")}>配置协同权限</button></div>
      </section>
    </div>
  );
}
