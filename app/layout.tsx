import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "博笛智家｜全链路业务管理",
    template: "%s｜博笛智家",
  },
  description:
    "基于博笛制造 AWSPaaS 配置复刻的客户、销售、设计、工程、采购、财务与售后业务管理系统。",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
