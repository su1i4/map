import { create } from "zustand";
import type { AuthResponse, SessionStatus, User } from "./types";

interface SessionState {
  status: SessionStatus;
  user: User | null;
  /** Access-токен живёт только в памяти — XSS не утащит его из localStorage. */
  accessToken: string | null;
  setSession: (data: AuthResponse) => void;
  clearSession: () => void;
}

export const useSessionStore = create<SessionState>((set) => ({
  status: "loading",
  user: null,
  accessToken: null,
  setSession: ({ user, accessToken }) =>
    set({ status: "authenticated", user, accessToken }),
  clearSession: () => set({ status: "guest", user: null, accessToken: null }),
}));
