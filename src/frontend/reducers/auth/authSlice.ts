import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { requests } from "utils";
import {
  User,
  LoginRequest,
  RegisterRequest,
  AuthResponse,
  ResendVerificationRequest,
} from "@/models/auth";

interface AuthState {
  user: User | null;
  token: string | null;
  isLoggedIn: boolean;
  loading: boolean;
  error: string | null;
}

const initialState: AuthState = {
  user: null,
  token: localStorage.getItem("token"),
  isLoggedIn: !!localStorage.getItem("token"),
  loading: false,
  error: null,
};

export const restoreSession = createAsyncThunk(
  "auth/restoreSession",
  async () => {
    const tokenResp = await requests.get<{
      accessToken?: string;
      access_token?: string;
      user?: User;
    }>("/auth/token");

    if (tokenResp.code !== 200) {
      localStorage.removeItem("token");
      return null;
    }

    const token = tokenResp.data?.accessToken || tokenResp.data?.access_token;
    if (!token) {
      localStorage.removeItem("token");
      return null;
    }

    const meResp = await requests.get<User>("/auth/me");
    if (meResp.code !== 200) {
      localStorage.removeItem("token");
      return null;
    }

    localStorage.setItem("token", token);
    return { token, user: meResp.data };
  },
);

export const sendVerificationCode = createAsyncThunk(
  "auth/sendVerificationCode",
  async (data: ResendVerificationRequest, { rejectWithValue }) => {
    try {
      const response = await requests.post("/auth/resend-verification", data);
      if (response.code !== 200) {
        return rejectWithValue(response.message);
      }
      return response.data;
    } catch (error: any) {
      return rejectWithValue(
        error.message || "Failed to send verification code",
      );
    }
  },
);

export const login = createAsyncThunk(
  "auth/login",
  async (data: LoginRequest, { rejectWithValue }) => {
    try {
      const response = await requests.post<AuthResponse>("/auth/login", data);
      if (response.code !== 200) {
        return rejectWithValue(response.message);
      }
      const token = response.data.accessToken || response.data.access_token;
      if (token) {
        localStorage.setItem("token", token);
      }
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.message || "Login failed");
    }
  },
);

export const register = createAsyncThunk(
  "auth/register",
  async (data: RegisterRequest, { rejectWithValue }) => {
    try {
      const response = await requests.post<AuthResponse>(
        "/auth/register",
        data,
      );
      if (response.code !== 201 && response.code !== 200) {
        // 201 Created
        return rejectWithValue(response.message);
      }
      const token = response.data.accessToken || response.data.access_token;
      if (token) {
        localStorage.setItem("token", token);
      }
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.message || "Registration failed");
    }
  },
);

export const logout = createAsyncThunk(
  "auth/logout",
  async (_, { rejectWithValue }) => {
    try {
      await requests.post("/auth/logout", {});
      localStorage.removeItem("token");
      return;
    } catch (error: any) {
      return rejectWithValue(error.message || "Logout failed");
    }
  },
);

export const getUserInfo = createAsyncThunk(
  "auth/getUserInfo",
  async (_, { rejectWithValue }) => {
    try {
      const response = await requests.get<User>("/auth/me");
      if (response.code !== 200) {
        return rejectWithValue(response.message);
      }
      return response.data;
    } catch (error: any) {
      return rejectWithValue(error.message || "Failed to fetch user info");
    }
  },
);

const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    clearError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      // Login
      .addCase(login.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(login.fulfilled, (state, action) => {
        state.loading = false;
        state.isLoggedIn = true;
        state.token =
          action.payload.accessToken || action.payload.access_token || null;
        state.user = action.payload.user;
      })
      .addCase(login.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Register
      .addCase(register.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(register.fulfilled, (state, action) => {
        state.loading = false;
        const token = action.payload.accessToken || action.payload.access_token;
        if (token) {
          state.isLoggedIn = true;
          state.token = token;
          state.user = action.payload.user;
        }
      })
      .addCase(register.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload as string;
      })
      // Logout
      .addCase(logout.fulfilled, (state) => {
        state.user = null;
        state.token = null;
        state.isLoggedIn = false;
      })
      // Restore Session
      .addCase(restoreSession.pending, (state) => {
        state.loading = true;
      })
      .addCase(restoreSession.fulfilled, (state, action) => {
        state.loading = false;
        if (action.payload) {
          state.user = action.payload.user;
          state.token = action.payload.token;
          state.isLoggedIn = true;
        } else {
          state.user = null;
          state.token = null;
          state.isLoggedIn = false;
        }
      })
      .addCase(restoreSession.rejected, (state) => {
        state.loading = false;
        state.user = null;
        state.token = null;
        state.isLoggedIn = false;
        localStorage.removeItem("token");
      })
      // Get User Info
      .addCase(getUserInfo.pending, (state) => {
        state.loading = true;
      })
      .addCase(getUserInfo.fulfilled, (state, action) => {
        state.loading = false;
        state.user = action.payload;
        state.isLoggedIn = true;
        state.token = state.token || localStorage.getItem("token");
      })
      .addCase(getUserInfo.rejected, (state) => {
        state.loading = false;
        // If getting user info fails (e.g. 401), we should probably logout
        state.user = null;
        state.token = null;
        state.isLoggedIn = false;
        localStorage.removeItem("token");
      });
  },
});

export const { clearError } = authSlice.actions;
export default authSlice.reducer;
