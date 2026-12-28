import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { Visitors } from "@/lib/admin/api";
import en from "@/messages/en.json";
import ko from "@/messages/ko.json";
import VisitorsReport from "./VisitorsReport";

const data: Visitors = {
  guests: { day: 2, week: 5, total: 12 },
  members: { day: 0, week: 1, total: 3 },
  runs_total: 9,
  items: [
    { id: "a", kind: "guest", name: "Guest 1f2e", email: null, first_seen: "2026-12-28T13:00:00Z", last_seen: "2026-12-28T13:20:00Z", files: 1, runs: 1 },
    { id: "b", kind: "member", name: "Kim", email: "kim@example.com", first_seen: "2026-12-01T00:00:00Z", last_seen: "2026-12-27T16:00:00Z", files: 0, runs: 0 },
  ],
};

function render(locale: "en" | "ko", value: Visitors) {
  return renderToStaticMarkup(
    <NextIntlClientProvider locale={locale} messages={locale === "en" ? en : ko} timeZone="UTC">
      <VisitorsReport data={value} timeZone="Asia/Seoul" onRefresh={() => {}} />
    </NextIntlClientProvider>,
  );
}

describe("the visitors page", () => {
  it("shows the counts and each visitor in the reader's time zone", () => {
    const html = render("en", data);
    for (const text of ["Guest 1f2e", "kim@example.com", "Dec 28, 2026, 10:20", "Dec 28, 2026, 1:00", ">12<", ">9<"]) expect(html).toContain(text);
  });

  it("is in Korean on the Korean site", () => {
    const html = render("ko", data);
    for (const text of ["방문자", "게스트", "마지막 활동", "2026. 12. 28. 오후 10:20"]) expect(html).toContain(text);
  });

  it("says so when nobody came", () => {
    expect(render("en", { ...data, items: [] })).toContain("Nobody has visited yet.");
  });
});
