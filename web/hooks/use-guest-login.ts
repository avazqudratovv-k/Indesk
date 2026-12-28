"use client";

import { useRouter } from "next/navigation";
import { useLocale } from "next-intl";
import { useState } from "react";
import { useSessionActions } from "@/hooks/use-session";
import { ApiError } from "@/lib/api/errors";
import { guestLogin } from "@/lib/auth/api";
import { dropPendingSessionEnded } from "@/lib/auth/notice";
import { mailLang } from "@/lib/auth/recovery";

// "Try as guest" from any page. `enter` gives the error, or null once the guest is on the way to `destination`
// (`busy` then stays on, so a second tap cannot make a second account).
export function useGuestLogin(destination: string): { busy: boolean; enter: () => Promise<ApiError | null> } {
  const locale = useLocale();
  const router = useRouter();
  const { startSession } = useSessionActions();
  const [busy, setBusy] = useState(false);

  async function enter() {
    setBusy(true);
    try {
      const user = await guestLogin(mailLang(locale));
      dropPendingSessionEnded();
      startSession(user);
      router.replace(destination);
      return null;
    } catch (caught) {
      setBusy(false);
      return caught instanceof ApiError ? caught : new ApiError(0, "UNKNOWN");
    }
  }

  return { busy, enter };
}
