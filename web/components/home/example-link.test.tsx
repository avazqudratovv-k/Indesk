import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { EXAMPLE_ID } from "@/lib/report/real/id";
import HomeClosing from "./HomeClosing";
import HomeHero from "./HomeHero";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: () => {} }), usePathname: () => "/" }));

it.each([
  ["hero", HomeHero],
  ["closing", HomeClosing],
])("the %s button opens the public example, which needs no login", (_name, Section) => {
  const html = renderToStaticMarkup(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <Section />
    </NextIntlClientProvider>,
  );
  const link = html.split("<a ").find((part) => part.includes("Try an example"));
  expect(link).toContain(`href="/reports/${EXAMPLE_ID}"`);
});
