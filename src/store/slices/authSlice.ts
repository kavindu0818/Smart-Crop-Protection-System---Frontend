import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface User {
  id: string;
  name: string;
  email: string;
  role: "farmer" | "admin";
  phone: string;
  notificationPrefs?: { inApp: boolean; email: boolean; sms: boolean };
}

export interface AuthState {
  currentUser: User | null;
  users: User[];
}

const STORAGE_KEY_USER = "cropguard_user_v1";

function loadUser(): User | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw || raw === "logged_out") return null;
    const user = JSON.parse(raw) as User;
    // Clear out any old mock data
    if (user?.email === "farmer@cropguard.io" || user?.name === "Farmer John") {
      localStorage.removeItem(STORAGE_KEY_USER);
      return null;
    }
    return user;
  } catch (_e) {
    return null;
  }
}

function saveUser(user: User | null) {
  if (typeof window === "undefined") return;
  try {
    if (user) {
      localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
    } else {
      localStorage.removeItem(STORAGE_KEY_USER);
      localStorage.removeItem("auth_token");
    }
  } catch (_e) {
    // ignore
  }
}

const initialState: AuthState = {
  currentUser: loadUser(),
  users: [],
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login: (
      state,
      action: PayloadAction<
        | {
            id?: string;
            email: string;
            name?: string;
            phone?: string;
            role?: "farmer" | "admin";
            notificationPrefs?: { inApp: boolean; email: boolean; sms: boolean };
          }
        | string
      >,
    ) => {
      const payload = typeof action.payload === "string" ? { email: action.payload } : action.payload;
      const email = payload.email;
      const role = payload.role || (email.toLowerCase().includes("admin") ? "admin" : "farmer");
      const name = payload.name || email.split("@")[0];
      const phone = payload.phone || "";

      state.currentUser = {
        id: payload.id || "user-" + Date.now(),
        name,
        email,
        role,
        phone,
        notificationPrefs: payload.notificationPrefs || { inApp: true, email: true, sms: false },
      };
      saveUser(state.currentUser);
    },
    logout: (state) => {
      state.currentUser = null;
      saveUser(null);
    },
    switchRole: (state, action: PayloadAction<"farmer" | "admin">) => {
      if (state.currentUser) {
        state.currentUser.role = action.payload;
        saveUser(state.currentUser);
      }
    },
    updateCurrentUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.currentUser) {
        state.currentUser = { ...state.currentUser, ...action.payload };
        saveUser(state.currentUser);
      }
    },
    setUsers: (state, action: PayloadAction<User[]>) => {
      state.users = action.payload;
    },
  },
});

export const { login, logout, switchRole, updateCurrentUser, setUsers } = authSlice.actions;

export const selectCurrentUser = (state: { auth: AuthState }) => state.auth.currentUser;
export const selectIsAuthenticated = (state: { auth: AuthState }) =>
  Boolean(state.auth.currentUser);
export const selectUserRole = (state: { auth: AuthState }) => state.auth.currentUser?.role ?? null;
export const selectAllUsers = (state: { auth: AuthState }) => state.auth.users;

export default authSlice.reducer;

