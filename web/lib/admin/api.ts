import { apiClient } from "@/lib/api/client";

export type VisitorCount = { day: number; week: number; total: number };
export type Visitor = {
  id: string;
  kind: "guest" | "member";
  name: string;
  email: string | null;
  first_seen: string;
  last_seen: string;
  files: number;
  runs: number;
};
export type Visitors = { guests: VisitorCount; members: VisitorCount; runs_total: number; items: Visitor[] };

// 404 for everyone but the site owner (the server decides).
export function loadVisitors(signal?: AbortSignal): Promise<Visitors> {
  return apiClient().request<Visitors>("/api/admin/visitors", { signal });
}
