"use client";

import Link from "next/link";
import { useLanguage } from "@/components/providers/LanguageProvider";

const adminItems = [
  ["admin.sidebar.overview", "/admin"], ["admin.sidebar.reports", "/admin/reports"],
  ["admin.sidebar.moderation", "/admin/moderation"], ["admin.sidebar.users", "/admin/users"],
  ["admin.sidebar.performance", "/admin/performance"], ["admin.sidebar.blindSpots", "/admin/blind-spots"],
  ["admin.sidebar.knowledge", "/admin/knowledge"], ["admin.sidebar.audit", "/admin/audit"],
] as const;

export function AdminNavigation() {
  const { t } = useLanguage();
  return <>{adminItems.map(([key, href]) => (
    <Link key={key} href={href} className="nf-nav-link rounded-xl px-3 py-2.5 text-sm text-admin-sidebar-muted transition-colors hover:bg-admin-sidebar-hover hover:text-admin-sidebar-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {t(key)}
    </Link>
  ))}</>;
}
