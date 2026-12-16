import { apiFetch } from "@/shared/api/client";

export interface SavedPosition {
  id: string;
  fen: string;
  title: string;
  note: string;
  createdAt: string;
}

export const positionsApi = {
  list: () => apiFetch<SavedPosition[]>("/positions"),
  create: (body: { fen: string; title: string; note?: string }) =>
    apiFetch<SavedPosition>("/positions", { method: "POST", body }),
  remove: (id: string) => apiFetch<void>(`/positions/${id}`, { method: "DELETE" }),
};
