import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { users as initialUsers, type User } from "@/lib/mock-data";

export interface AuthState {
  currentUser: User | null;
  users: User[];
}

const initialState: AuthState = {
  currentUser: initialUsers[0] ?? null,
  users: initialUsers,
};

export const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    login: (state, action: PayloadAction<string>) => {
      const email = action.payload.toLowerCase();
      const found = state.users.find((u) => u.email.toLowerCase() === email);
      state.currentUser = found ?? state.users[0] ?? null;
    },
    logout: (state) => {
      state.currentUser = null;
    },
    switchRole: (state, action: PayloadAction<"farmer" | "admin">) => {
      const role = action.payload;
      const found = state.users.find((u) => u.role === role);
      if (found) {
        state.currentUser = found;
      }
    },
    updateCurrentUser: (state, action: PayloadAction<Partial<User>>) => {
      if (state.currentUser) {
        state.currentUser = { ...state.currentUser, ...action.payload };
        const idx = state.users.findIndex((u) => u.id === state.currentUser?.id);
        if (idx !== -1) {
          state.users[idx] = { ...state.users[idx], ...action.payload };
        }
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
