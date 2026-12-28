import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import VisitorsView from "@/components/admin/VisitorsView";
import RequireAuth from "@/components/auth/RequireAuth";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("admin");
  return { title: `${t("title")} · Indesk`, robots: { index: false, follow: false } };
}

export default function Page() {
  return (
    <RequireAuth>
      <VisitorsView />
    </RequireAuth>
  );
}
