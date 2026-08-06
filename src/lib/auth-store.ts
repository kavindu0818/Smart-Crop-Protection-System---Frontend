import { useSyncExternalStore } from "react";
import { users, type User } from "./mock-data";

let currentUser: User | null = users[0];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const subscribe = (cb: () => void) => {
  listeners.add(cb);
  return () => listeners.delete(cb);
};

export const useAuthUser = () =>
  useSyncExternalStore(
    subscribe,
    () => currentUser,
    () => currentUser,
  );

export const authActions = {
  login(email: string) {
    const found = users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    currentUser = found ?? users[0];
    emit();
    return true;
  },
  logout() {
    currentUser = null;
    emit();
  },
  switchRole(role: "farmer" | "admin") {
    const u = users.find((x) => x.role === role);
    if (u) {
      currentUser = u;
      emit();
    }
  },
};
