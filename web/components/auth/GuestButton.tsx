"use client";

import { useTranslations } from "next-intl";
import Button, { type ButtonSize, type ButtonVariant } from "@/components/ui/Button";
import { useGuestLogin } from "@/hooks/use-guest-login";
import { postNotice } from "@/lib/auth/notice";

// The header and home page button. There is no form around it to show an error, so a refusal becomes a notice.
export default function GuestButton({ variant, size, className }: { variant?: ButtonVariant; size?: ButtonSize; className?: string }) {
  const t = useTranslations("auth");
  const { busy, enter } = useGuestLogin("/workspace");

  async function onClick() {
    if (await enter()) postNotice({ kind: "guestUnavailable" });
  }

  return (
    <Button variant={variant} size={size} className={className} onClick={onClick} disabled={busy}>
      {busy ? t("guest.submitting") : t("guest.cta")}
    </Button>
  );
}
