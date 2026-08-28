import type { Metadata } from "next";
import { DesignCamp } from "./design-camp";

export const metadata: Metadata = {
  title: "造境营｜住宅产品研发中心",
  description: "将高频宅基地、母版任务卡、12页提案母版、版式规范、产品任务与产品编号集中管理。",
};

export default function DesignCampPage() {
  return <DesignCamp />;
}
