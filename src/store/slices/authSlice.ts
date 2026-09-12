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

const initialState: AuthState = {
  currentUser: null,
  users: [],
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login: (state, action: PayloadAction<string>) => {
      // In a real implementation this would receive the actual user object from the backend
      // Since the backend lacks auth, we'll create a placeholder user based on the email
      const email = action.payload;
      const role = email.toLowerCase().includes("admin") ? "admin" : "farmer";
      
      state.currentUser = {
        id: "user-" + Date.now(),
        name: email.split("@")[0],
        email,
        role,
        phone: "N/A"
      };
    },
    logout: (state) => {
      state.currentUser = null;
    },
    switchRole: (state, action: PayloadAction<"farmer" | "admin">) => {
      if (state.currentUser) {
        state.currentUser.role = action.payload;
      }
    },
    updateCurrentUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.currentUser) {
        state.currentUser = { ...state.currentUser, ...action.payload };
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
