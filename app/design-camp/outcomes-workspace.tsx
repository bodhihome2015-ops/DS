"use client";

import { useState } from "react";
import { OUTCOMES, PRODUCT_DRAFT, PROPOSAL_PAGES, REVIEW_CHECKLIST, TASKS } from "./data";

function downloadSiteTemplate() {
  const headers = ["客户/项目编号", "面宽(m)", "进深(m)", "出现次数", "占比", "常见层数", "家庭结构", "卧室数", "风格", "数据来源", "核验人"];
  const example = ["示例-请删除", "21", "15", "", "", "二层", "三代", "5", "现代新中式", "历史客户台账", ""];
  const csv = `\ufeff${[headers, example].map((row) => row.map((cell) => `"${cell}"`).join(",")).join("\n")}`;
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "博笛_高频宅基地规格_数据采集模板.csv";
  anchor.click();
  URL.revokeObjectURL(url);
}

function OutcomeOne() {
  return <div className="camp-outcome-detail"><div className="camp-detail-heading"><div><span>成果 1</span><h2>《高频宅基地规格 TOP 清单》</h2><p>先统计历史客户，再决定母版规格。当前没有可核验的尺寸明细，因此不输出虚假排名。</p></div><button className="camp-button" type="button" onClick={downloadSiteTemplate}>下载数据采集模板</button></div>
    <div className="camp-metric-row"><div><strong>0</strong><span>已核验客户样本</span></div><div><strong>0</strong><span>可计算规格占比</span></div><div><strong>1</strong><span>老板建议候选</span></div></div>
    <div className="camp-table-scroll"><table className="camp-data-table"><thead><tr><th>规格</th><th>出现次数</th><th>占比</th><th>常见层数</th><th>家庭结构</th><th>卧室</th><th>风格</th><th>证据状态</th></tr></thead><tbody><tr><td>21m × 15m</td><td>待统计</td><td>待统计</td><td>待统计</td><td>待统计</td><td>待统计</td><td>待统计</td><td><span className="camp-status camp-status--warning">老板建议候选，非 TOP1 结论</span></td></tr></tbody></table></div>
    <div className="camp-method-box"><h3>统计口径</h3><ol><li>一行只代表一个真实客户 / 项目，不把同一客户多版方案重复计算。</li><li>面宽与进深先统一单位和方向，再按公司确定的容差归并规格。</li><li>占比 = 某规格有效样本数 ÷ 全部有效样本数；缺尺寸样本不进入分母。</li><li>每条记录保留来源文件与核验人，无法追溯的不作为冻结依据。</li></ol></div>
  </div>;
}

function OutcomeTwo() {
  const rows = [["母版编号", `${PRODUCT_DRAFT.id} / ${PRODUCT_DRAFT.version}`], ["宅基地尺寸", PRODUCT_DRAFT.site], ["朝向 / 道路", `${PRODUCT_DRAFT.orientation} / ${PRODUCT_DRAFT.road}`], ["层数", `${PRODUCT_DRAFT.floors} 层（工作假设）`], ["家庭模型", `${PRODUCT_DRAFT.family}（工作假设）`], ["卧室 / 卫生间", `${PRODUCT_DRAFT.bedrooms} 卧 / ${PRODUCT_DRAFT.bathrooms} 卫（工作假设）`], ["必须满足", "老人房 / 独立厨房 / 大客厅 / 车位 / 储藏 / 院落（待确认）"], ["目标风格", PRODUCT_DRAFT.style], ["设计核心命题", "长辈不跨层 / 会客与家务分流 / 共享空间望向院落 / 二层成长弹性"], ["主设计师", "待老板指定"], ["协同人", "平面待定 / 逻辑包装待定 / 3D视觉待定 / 编辑审核待定"], ["本次交付版本", PRODUCT_DRAFT.version]];
  return <div className="camp-outcome-detail"><div className="camp-detail-heading"><div><span>成果 2</span><h2>《母版任务卡》工作草案</h2><p>已把能确定的内容填入；所有推断均标注为工作假设，未冒充老板确认或历史数据。</p></div><span className="camp-status camp-status--warning">未达到完成版</span></div><dl className="camp-master-card">{rows.map(([term, value]) => <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl><div className="camp-rfi"><strong>冻结前必须回答</strong><p>朝向与道路？真实家庭成员？目标总建面？主设计师与协同人？是否确认为现代新中式？</p></div></div>;
}

function OutcomeThree() {
  const [selected, setSelected] = useState("01");
  const page = PROPOSAL_PAGES.find((item) => item.number === selected)!;
  return <div className="camp-outcome-detail"><div className="camp-detail-heading"><div><span>成果 3</span><h2>《博笛标准住宅设计提案》12 页母版</h2><p>页面结构和写作口径已建立；专业图纸、效果图与漫游仍需设计团队完成。</p></div><button className="camp-button" type="button" onClick={() => window.print()}>打印母版结构</button></div>
    <div className="camp-template-layout"><nav aria-label="12页母版页序">{PROPOSAL_PAGES.map((item) => <button key={item.number} type="button" aria-current={selected === item.number ? "page" : undefined} onClick={() => setSelected(item.number)}><b>{item.number}</b><span>{item.title}</span><small>{item.ready ? "已写结构" : "待专业资料"}</small></button>)}</nav><article className="camp-template-preview"><header><span>{page.number} / 12</span><small>{PRODUCT_DRAFT.id} · {PRODUCT_DRAFT.version}</small></header><div><p className="camp-kicker">BODHI STANDARD HOME</p><h3>{page.title}</h3><p>{page.required}</p></div><footer><strong>验收红线</strong><span>{page.redline}</span></footer></article></div>
  </div>;
}

function OutcomeFour() {
  return <div className="camp-outcome-detail"><div className="camp-detail-heading"><div><span>成果 4</span><h2>冻结版式与内容规范 · V0.1</h2><p>以下为待评审规范。集中评审通过后升级 V1.1 并锁定，设计师不得自行改页序和结构。</p></div><span className="camp-status">待集中评审</span></div>
    <div className="camp-spec-grid"><article><span>01</span><h3>画布与网格</h3><p>16:9 横版；统一安全边距；平面、外观、文字三类页面使用固定栅格。</p></article><article><span>02</span><h3>字体层级</h3><p>标题采用稳重中文衬线体系；正文采用清晰无衬线；一页不超过三层字号。</p></article><article><span>03</span><h3>品牌色系</h3><div className="camp-swatches"><i style={{ background: "#21483e" }} /><i style={{ background: "#ba633e" }} /><i style={{ background: "#f5f1e8" }} /><i style={{ background: "#172c27" }} /></div><p>松针绿、陶土橙、宣纸白、墨绿黑。颜色用于信息层级，不作装饰堆叠。</p></article><article><span>04</span><h3>图像规范</h3><p>主视觉高分辨率；平面图彩色清晰；外观与室内同一设计语言；AI 图必须人工校核。</p></article><article><span>05</span><h3>编号与版本</h3><p>BD-[面宽][进深]-[序号]-[版本]；重大布局升主版本，文案 / 视觉小调升小版本。</p></article><article><span>06</span><h3>写作结构</h3><p>每页回答“为谁、解决什么、为什么这样设计、下一步是什么”，不堆专业术语。</p></article></div>
    <div className="camp-review-board"><h3>冻结验收</h3><ul>{REVIEW_CHECKLIST.map((item) => <li key={item}><span>□</span>{item}</li>)}</ul></div>
  </div>;
}

function OutcomeFiveSix({ outcome }: { outcome: "5" | "6" }) {
  return <div className="camp-outcome-detail"><div className="camp-detail-heading"><div><span>成果 {outcome}</span><h2>{outcome === "5" ? "《首批产品任务分配表》" : "下一批产品编号、负责人、当前状态"}</h2><p>{outcome === "5" ? "先明确唯一主设计师与协同角色，再启动批量生产。" : "正式编号必须等待 TOP 规格清单确认，不能用猜测生成虚假产品池。"}</p></div><span className="camp-status camp-status--warning">等待负责人确认</span></div>
    <div className="camp-table-scroll"><table className="camp-data-table"><thead><tr><th>产品编号</th><th>基地规格</th><th>家庭模型</th><th>风格</th><th>主设计师</th><th>协同</th><th>版本</th><th>状态</th></tr></thead><tbody>{TASKS.map((task, index) => <tr key={`${task.id}-${index}`}><td>{task.id}</td><td>{task.site}</td><td>{task.family}</td><td>{task.style}</td><td>{task.owner}</td><td>{task.support}</td><td>{index === 0 ? "V0.1-DRAFT" : "待生成"}</td><td><span className="camp-status">{task.status}</span></td></tr>)}</tbody></table></div>
    <div className="camp-role-grid"><article><strong>主设计师 / 产品负责人</strong><p>对母版结果负责；统一平面、空间和最终设计判断。</p></article><article><strong>户型 / 平面</strong><p>负责面积、功能、动线、家具布置与尺寸合理性。</p></article><article><strong>设计逻辑包装</strong><p>把“为什么”讲清楚；负责家庭画像、核心理念与居住逻辑。</p></article><article><strong>视觉表现 / AI 对接</strong><p>负责建筑外观、室内效果、3D 漫游与工具流程。</p></article><article><strong>产品编辑 / 审核</strong><p>负责模板、编号、版本、排版、缺项检查与入库资料。</p></article></div>
  </div>;
}

export function OutcomesWorkspace() {
  const [active, setActive] = useState("1");
  return <div className="camp-page"><section className="camp-page-hero camp-page-hero--outcomes"><div><p className="camp-kicker">OUTCOMES 1–6 / 首日成果中心</p><h1>老板要求的六项成果，按事实成熟度推进</h1><p>“结构已建立”和“内容已完成”分开显示；缺数据、缺负责人或缺专业图纸都会明确标注。</p></div><div className="camp-outcome-total"><strong>{Math.round(OUTCOMES.reduce((sum, item) => sum + item.completion, 0) / OUTCOMES.length)}%</strong><span>平均结构完成度</span><small>不代表专业内容已验收</small></div></section>
    <div className="camp-outcome-workspace"><nav className="camp-outcome-tabs" aria-label="成果切换">{OUTCOMES.map((item, index) => <button type="button" key={item.id} aria-current={active === String(index + 1) ? "page" : undefined} onClick={() => setActive(String(index + 1))}><span>{index + 1}</span><div><strong>{item.shortTitle}</strong><small>{item.status} · {item.completion}%</small></div></button>)}</nav><div className="camp-outcome-content">{active === "1" ? <OutcomeOne /> : active === "2" ? <OutcomeTwo /> : active === "3" ? <OutcomeThree /> : active === "4" ? <OutcomeFour /> : <OutcomeFiveSix outcome={active as "5" | "6"} />}</div></div>
  </div>;
}
