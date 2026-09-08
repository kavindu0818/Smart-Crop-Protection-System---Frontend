import { store, selectCurrentUser, login, logout, switchRole } from "@/store";
import { type User } from "./mock-data";

export const useAuthUser = (): User | null => {
  return selectCurrentUser(store.getState());
};

export const authActions = {
  login(email: string) {
    store.dispatch(login(email));
    return true;
  },
  logout() {
    store.dispatch(logout());
  },
  switchRole(role: "farmer" | "admin") {
    store.dispatch(switchRole(role));
  },
};
