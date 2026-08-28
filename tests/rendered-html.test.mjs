import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

async function render(pathname = "/") {
  const workerUrl = new URL("../dist/server/index.js", import.meta.url);
  workerUrl.searchParams.set("test", `${process.pid}-${Date.now()}`);
  const { default: worker } = await import(workerUrl.href);

  return worker.fetch(
    new Request(`http://localhost${pathname}`, {
      headers: { accept: "text/html" },
    }),
    {
      ASSETS: {
        fetch: async () => new Response("Not found", { status: 404 }),
      },
    },
    {
      waitUntil() {},
      passThroughOnException() {},
    },
  );
}

test("server-renders the residential product center", async () => {
  const response = await render("/design-camp");
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>造境营｜住宅产品研发中心｜博笛智家<\/title>/);
  assert.match(html, /博笛住宅产品研发中心/);
  assert.match(html, /标准户型库/);
  assert.match(html, /定制提案/);
  assert.match(html, /正式展示/);
  assert.doesNotMatch(html, /上传零散资料/);
});

test("server-renders the replicated business workspace", async () => {
  const response = await render();
  assert.equal(response.status, 200);
  assert.match(response.headers.get("content-type") ?? "", /^text\/html\b/i);

  const html = await response.text();
  assert.match(html, /<title>博笛智家｜全链路业务管理<\/title>/);
  assert.match(html, /博笛智家/);
  assert.match(html, /经营总览/);
  assert.match(html, /配置复刻/);
  assert.match(html, /搜索 51 个功能/);
  assert.doesNotMatch(html, /Your site is taking shape|Building your site/);
});

test("keeps the exported application definition connected", async () => {
  const [definitionSource, pageSource, layoutSource] = await Promise.all([
    readFile(new URL("../app/data/app-definition.json", import.meta.url), "utf8"),
    readFile(new URL("../app/page.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/layout.tsx", import.meta.url), "utf8"),
  ]);
  const definition = JSON.parse(definitionSource);
  const pages = definition.navigation.flatMap((group) => group.pages);

  assert.equal(definition.navigation.length, 10);
  assert.equal(pages.length, 51);
  assert.equal(definition.businessObjects.length, 40);
  assert.equal(definition.forms.length, 30);
  assert.equal(definition.dataViews.length, 37);
  assert.equal(definition.processes.length, 62);
  assert.match(pageSource, /<ManufacturingApp \/>/);
  assert.match(layoutSource, /lang="zh-CN"/);
});

test("keeps the expanded client and homestead intake fields", async () => {
  const source = await readFile(new URL("../app/design-camp/proposal-generator.tsx", import.meta.url), "utf8");
  assert.match(source, /家庭与分层空间/);
  assert.match(source, /宅基地与周边条件/);
  assert.match(source, /红线 \/ 退界 \/ 滴水要求/);
  assert.match(source, /未测量或未审批时只记录线索/);
  assert.match(source, /现场照片、测绘、手绘或需求附件/);
});

test("enforces server-side project permissions for records and files", async () => {
  const [accessSource, recordsSource, filesSource] = await Promise.all([
    readFile(new URL("../app/lib/server-access.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/records/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/files/route.ts", import.meta.url), "utf8"),
  ]);
  assert.match(accessSource, /oai-authenticated-user-id/);
  assert.match(accessSource, /assertProjectAccess/);
  assert.match(recordsSource, /owner_user_id/);
  assert.match(recordsSource, /visibility = 'project'/);
  assert.match(filesSource, /uploaded_files/);
  assert.match(filesSource, /该文件仅上传者可查看/);
});

test("separates internal release readiness from customer-facing approval", async () => {
  const source = await readFile(new URL("../app/design-camp/release-readiness.tsx", import.meta.url), "utf8");
  assert.match(source, /私有内部试用/);
  assert.match(source, /多人协同使用/);
  assert.match(source, /客户正式展示/);
  assert.match(source, /当前候选母版不能作为正式户型销售/);
});

test("keeps the standard-plan evidence-to-proposal workflow connected", async () => {
  const [studioSource, librarySource] = await Promise.all([
    readFile(new URL("../app/design-camp/standard-plan-studio.tsx", import.meta.url), "utf8"),
    readFile(new URL("../app/design-camp/product-library.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(studioSource, /十类资料，对应十二页提案/);
  assert.match(studioSource, /系统不会把未读取的图纸、图片或未确认参数写成事实/);
  assert.match(studioSource, /生成文案分析与 12 页提案/);
  assert.match(studioSource, /冻结并进入客户展示库/);
  assert.match(studioSource, /design-camp-standard-source/);
  assert.match(studioSource, /design-camp-standard-product/);
  assert.match(librarySource, /ExternalPlanProposal/);
  assert.match(librarySource, /record.status === "已冻结"/);
});

test("separates public showcase reads from authenticated internal writes", async () => {
  const [sessionSource, publicProductsSource, accessSource, generatorSource] = await Promise.all([
    readFile(new URL("../app/api/session/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/api/public-products/route.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/lib/server-access.ts", import.meta.url), "utf8"),
    readFile(new URL("../app/design-camp/proposal-generator.tsx", import.meta.url), "utf8"),
  ]);
  assert.match(sessionSource, /authenticated: false/);
  assert.match(publicProductsSource, /status = '已冻结'/);
  assert.match(publicProductsSource, /publicData/);
  assert.match(accessSource, /BOOTSTRAP_ADMIN_USER_ID/);
  assert.match(generatorSource, /公开模式只在当前浏览器生成预览/);
  assert.match(generatorSource, /if \(!publicMode\)/);
});
