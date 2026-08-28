export type OutcomeStatus = "待补资料" | "草案" | "搭建中" | "待分配" | "已冻结";

export type ProductDraft = {
  id: string;
  name: string;
  version: string;
  status: string;
  evidence: string;
  site: string;
  width: number;
  depth: number;
  floors: number;
  bedrooms: number;
  bathrooms: number;
  area: number;
  family: string;
  style: string;
  orientation: string;
  road: string;
  summary: string;
  tags: string[];
  adjustable: string[];
  suitedFor: string[];
  designIdeas: Array<{ title: string; description: string }>;
};

export const PRODUCT_DRAFT: ProductDraft = {
  id: "BD-2115-01",
  name: "合院序厅 · 多代共居候选母版",
  version: "V0.1-DRAFT",
  status: "待补资料 / 待评审",
  evidence: "21×15m 来自老板文件的优先候选建议；其余参数为系统工作假设，未冻结、不可施工。",
  site: "21m × 15m",
  width: 21,
  depth: 15,
  floors: 2,
  bedrooms: 5,
  bathrooms: 3,
  area: 250,
  family: "5口三代家庭",
  style: "现代新中式",
  orientation: "待现场确认",
  road: "待踏勘确认",
  summary:
    "以一层长辈日常、家庭共享与独立餐厨为核心，二层承接主人、孩子与弹性客房。入口、院落、客厅形成清晰礼序，同时缩短家务动线并保留代际私密。",
  tags: ["老人房在首层", "独立厨房", "双层共享客厅", "院落关系", "弹性客房"],
  adjustable: ["卧室数量", "楼梯位置", "厨房开合", "主入口方向", "车位与院落", "立面材料"],
  suitedFor: ["宅基地接近 21×15m", "三代 5–7 人共居", "需要首层老人套房", "重视会客礼序与独立餐厨"],
  designIdeas: [
    { title: "长辈生活不跨层", description: "老人房、常用卫生间、餐厨与院落集中在首层，减少高频上下楼。" },
    { title: "会客与家务不打架", description: "前场会客、后场餐厨与家务形成清晰分区，访客无需穿越家庭私密区。" },
    { title: "共享中心看得见院子", description: "客厅、餐厅与院落建立连续视线，让采光、看护和家庭交流发生在同一中心。" },
    { title: "二层保留成长弹性", description: "孩子房、书房与客房可在未来切换，适应返乡居住、远程办公和临时照护。" },
  ],
};

export const OUTCOMES: Array<{
  id: string;
  title: string;
  shortTitle: string;
  category: string;
  status: OutcomeStatus;
  completion: number;
  next: string;
}> = [
  { id: "top-sites", title: "高频宅基地规格 TOP 清单", shortTitle: "高频规格", category: "数据采集", status: "待补资料", completion: 20, next: "导入历史客户宅基地明细" },
  { id: "master-card", title: "母版任务卡完成版", shortTitle: "母版任务卡", category: "候选母题", status: "草案", completion: 58, next: "确认朝向、道路、家庭与主设计师" },
  { id: "proposal", title: "博笛标准住宅设计提案母版", shortTitle: "12页母版", category: "销售提案", status: "搭建中", completion: 72, next: "补平面、外观、核心空间与3D入口" },
  { id: "visual-spec", title: "冻结后的 12 页模板及版式规范", shortTitle: "版式规范", category: "公司标准", status: "搭建中", completion: 68, next: "集中评审后冻结 V1.1" },
  { id: "assignments", title: "首批产品任务分配表", shortTitle: "任务分配", category: "研发排产", status: "待分配", completion: 35, next: "老板指定主设计师和协同人" },
  { id: "next-batch", title: "下一批产品编号、负责人、当前状态", shortTitle: "产品台账", category: "产品入库", status: "待分配", completion: 30, next: "TOP 清单确认后生成正式编号" },
];

export const PROPOSAL_PAGES = [
  { number: "01", title: "封面", required: "产品编号、宅基地尺寸、产品名称、主视觉效果图、版本号", redline: "第一眼必须像产品，不放复杂说明。", ready: true },
  { number: "02", title: "设计师 / 团队", required: "主设计师、经验、擅长领域、代表作品、设计主张、协同团队", redline: "说明擅长解决什么，不写空洞头衔。", ready: false },
  { number: "03", title: "基地条件", required: "面宽、进深、朝向、道路、入口、周边、退距 / 院落、现状示意", redline: "尺寸和朝向必须明确，信息不全不得正式发布。", ready: false },
  { number: "04", title: "家庭画像", required: "人数、老人 / 孩子、代际关系、卧室、习惯、停车、储藏、会客", redline: "写真实生活场景，不写泛化的三代同堂。", ready: true },
  { number: "05", title: "核心设计理念", required: "3–5 条采光、动静、代际、礼序、院落、私密与社交命题", redline: "讲为什么这样设计，而不是只讲有什么。", ready: true },
  { number: "06", title: "传统居住 / 空间逻辑", required: "入口、院门、主房、厨卫、楼梯、采光、通风、长幼关系", redline: "专业、克制、可解释，避免迷信化和绝对化。", ready: true },
  { number: "07", title: "一层平面", required: "彩色清晰平面、尺寸、面积、房间名、家具、5 个编号亮点", redline: "不能只贴黑白 CAD；图旁必须有可讲解亮点。", ready: false },
  { number: "08", title: "二层 / 其他平面", required: "统一表达二层；一层产品改为屋顶、院落或功能深化", redline: "所有楼层表达方式必须统一。", ready: false },
  { number: "09", title: "动线与关系", required: "主人、老人、孩子、访客、会客、家务动线及动静、公私、洁污关系", redline: "每条线对应真实生活场景，不做装饰性分析图。", ready: true },
  { number: "10", title: "建筑外观", required: "正立面、主要侧立面、鸟瞰、风格关键词与材料方向", redline: "至少一张可用于销售展示的主视觉。", ready: false },
  { number: "11", title: "核心空间", required: "客厅、餐厨、主卧、老人房、楼梯厅、庭院 4–6 张效果", redline: "内外风格一致，禁止拼图感。", ready: false },
  { number: "12", title: "3D 漫游 + 适配说明", required: "二维码 / 链接、适配宅基地与家庭、预算 / 风格、可调整项", redline: "销售必须知道拿给谁看、下一步怎么谈。", ready: false },
] as const;

export const REVIEW_CHECKLIST = [
  "客户不依赖设计师解释，也能基本理解",
  "销售可以独立讲解 10 分钟",
  "讲清楚为什么这样设计，而不只画了什么",
  "平面图达到展示级，不是原始 CAD 截图",
  "体现家庭结构、生活方式与老人 / 孩子真实场景",
  "传统居住逻辑专业、克制、可解释",
  "外观、室内和平面使用同一套设计语言",
  "提供 3D 动画或漫游入口",
  "写清适合什么客户、哪些内容可调整",
  "产品编号、版本号、主设计师与协同人齐全",
] as const;

export const INTERNAL_STAGES = [
  ["01", "资料提交", "宅基地、家庭、预算与现场资料一次收齐"],
  ["02", "任务分派", "按准入等级、规格与负荷指定唯一负责人"],
  ["03", "协同设计", "平面、逻辑包装、视觉、编辑按同一母版协作"],
  ["04", "提案汇编", "系统检查 12 页缺项并形成销售汇报版本"],
  ["05", "集中评审", "问题清单闭环后冻结版式与产品版本"],
  ["06", "产品入库", "销售可检索调用，记录展示、踏勘与签约数据"],
] as const;

export const TASKS = [
  { id: "BD-2115-01-V0.1", site: "21×15m（候选）", family: "5口三代（假设）", style: "现代新中式", owner: "待指定", support: "平面 / 逻辑 / 视觉 / 审核待分配", status: "资料待确认" },
  { id: "待 TOP 清单生成", site: "待统计", family: "待统计", style: "待统计", owner: "待指定", support: "待分配", status: "未排产" },
  { id: "待 TOP 清单生成", site: "待统计", family: "待统计", style: "待统计", owner: "待指定", support: "待分配", status: "未排产" },
] as const;

export const LEGACY_AUDIT = [
  {
    name: "平谷张女士住宅概念设计",
    strength: "体块拆解、采光通风推演、两层平面与四类动线分析清晰，可保留为“设计证据”。",
    gap: "只有分析与图纸，缺家庭画像、团队、外观 / 室内、3D、适配边界和客户下一步。",
    reuse: "05 核心理念、07–09 平面与动线",
  },
  {
    name: "张先生私宅概念方案",
    strength: "覆盖客情、设计思路、技术图纸、功能分区、外观与室内意向，内容面相对完整。",
    gap: "分节空页较多、参考图替代了项目成果，版式疏散，缺产品编号、版本、团队与明确行动路径。",
    reuse: "04 家庭画像、07–11 提案内容清单",
  },
  {
    name: "平谷杨府设计方案汇报",
    strength: "平面调整对比、主动线 / 家政动线、SU 推敲、建筑与庭院效果表现较强。",
    gap: "图多解释少，章节风格跳变；缺客户问题、设计判断、适配说明、版本状态与服务承接。",
    reuse: "07–10 图纸、动线与外观表达",
  },
  {
    name: "模型 PPT（2021）",
    strength: "情绪开场、核心参数、外观逻辑、四类生活区、产品服务与售后信息更接近销售提案。",
    gap: "旧口径价格 / 保修待核，字体乱码与文字拥挤明显；缺基地证据、编号版本、3D 与定制准入。",
    reuse: "封面产品感、参数速览、生活场景与服务说明",
  },
] as const;

export const FAQS = [
  ["标准户型可以直接施工吗？", "不可以。标准产品用于需求匹配与前期沟通；正式施工必须结合现场、结构、地区规范和签约范围完成专业审核。"],
  ["普通客户能要求从零定制吗？", "不能。普通客户优先匹配 1–3 套标准产品；高意向客户可轻调整，达到准签约条件后才进入专项定制。"],
  ["哪些内容属于轻调整？", "卧室、楼梯、厨房、入口、局部院落与材料方向可在不改变产品核心结构的前提下评估调整。"],
  ["提案生成后就是最终报价吗？", "不是。提案中的面积和预算区间用于沟通，最终价格以现场条件、正式图纸、报价、合同与变更文件为准。"],
] as const;
