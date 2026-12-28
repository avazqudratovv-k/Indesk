import { useFormatter, useTranslations } from "next-intl";
import Button from "@/components/ui/Button";
import type { Visitors } from "@/lib/admin/api";
import styles from "./admin.module.css";

export default function VisitorsReport({ data, timeZone, onRefresh }: { data: Visitors; timeZone: string; onRefresh: () => void }) {
  const t = useTranslations("admin");
  const format = useFormatter();
  const when = (iso: string) => <time dateTime={iso}>{format.dateTime(new Date(iso), { dateStyle: "medium", timeStyle: "short", timeZone })}</time>;

  return (
    <main className={styles.main}>
      <div className={styles.head}>
        <div>
          <h1 className={styles.title}>{t("title")}</h1>
          <p className={styles.note}>{t("sub")}</p>
        </div>
        <Button size="sm" onClick={onRefresh}>
          {t("refresh")}
        </Button>
      </div>

      <div className={styles.cards}>
        {(["guests", "members"] as const).map((group) => (
          <section key={group} className={styles.card}>
            <h2 className={styles.cardTitle}>{t(group)}</h2>
            <dl className={styles.counts}>
              {(["day", "week", "total"] as const).map((span) => (
                <div key={span}>
                  <dt>{t(span)}</dt>
                  <dd>{format.number(data[group][span])}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
        <section className={styles.card}>
          <h2 className={styles.cardTitle}>{t("runs")}</h2>
          <dl className={styles.counts}>
            <div>
              <dt>{t("total")}</dt>
              <dd>{format.number(data.runs_total)}</dd>
            </div>
          </dl>
        </section>
      </div>

      <section className={styles.list} aria-labelledby="admin-list-title">
        <h2 id="admin-list-title" className={styles.listTitle}>
          {t("listTitle")}
        </h2>
        <p className={styles.note}>
          {t("listNote")} {t("times")}
        </p>
        {data.items.length === 0 ? (
          <p className={styles.empty}>{t("empty")}</p>
        ) : (
          <div className={styles.scroll} tabIndex={0} role="region" aria-labelledby="admin-list-title">
            <table className={styles.table}>
              <thead>
                <tr>
                  {(["name", "kind", "last", "first", "files", "runs"] as const).map((column) => (
                    <th key={column} scope="col">
                      {t(column)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.items.map((visitor) => (
                  <tr key={visitor.id}>
                    <th scope="row">
                      {visitor.name}
                      {visitor.email ? <span className={styles.email}>{visitor.email}</span> : null}
                    </th>
                    <td>{t(visitor.kind === "guest" ? "kindGuest" : "kindMember")}</td>
                    <td>{when(visitor.last_seen)}</td>
                    <td>{when(visitor.first_seen)}</td>
                    <td>{format.number(visitor.files)}</td>
                    <td>{format.number(visitor.runs)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
