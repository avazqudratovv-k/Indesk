"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import NotFound from "@/app/not-found";
import Button from "@/components/ui/Button";
import { ApiError } from "@/lib/api/errors";
import { loadVisitors, type Visitors } from "@/lib/admin/api";
import VisitorsReport from "./VisitorsReport";
import styles from "./admin.module.css";

type State = { status: "loading" } | { status: "error" } | { status: "hidden" } | { status: "ready"; data: Visitors };

export default function VisitorsView() {
  const t = useTranslations("admin");
  const tCommon = useTranslations("common");
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    loadVisitors(controller.signal).then(
      (data) => setState({ status: "ready", data }),
      (error) => {
        if (controller.signal.aborted) return;
        setState({ status: error instanceof ApiError && error.status === 404 ? "hidden" : "error" });
      },
    );
    return () => controller.abort();
  }, [attempt]);

  function reload() {
    setState({ status: "loading" });
    setAttempt((n) => n + 1);
  }

  if (state.status === "hidden") return <NotFound />;
  if (state.status === "ready") {
    // Only ever rendered in the browser, so its time zone is the reader's own.
    return <VisitorsReport data={state.data} timeZone={Intl.DateTimeFormat().resolvedOptions().timeZone} onRefresh={reload} />;
  }
  return (
    <main className={styles.main}>
      {state.status === "loading" ? (
        <p className={styles.note} role="status">
          {tCommon("loading")}
        </p>
      ) : (
        <div className={styles.error} role="alert">
          <p>{t("loadError")}</p>
          <Button size="sm" onClick={reload}>
            {t("retry")}
          </Button>
        </div>
      )}
    </main>
  );
}
