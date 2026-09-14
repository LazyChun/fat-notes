/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:28:55
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:28:55
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface SkillVersionSkillInfo {
  id?: string;
  name?: string;
  slug?: string;
  description?: string;
  category?: string;
}

export interface SkillLatestVersion {
  id: string;
  skill_id: string;
  version?: string;
  sem_ver?: string;
  status?: string;
  release_notes?: string;
  skill?: SkillVersionSkillInfo;
}

interface ListResponseData<T> {
  data?: T[];
}

interface SkillState {
  latestVersionBySkillId: Record<string, SkillLatestVersion | null>;
  loadingBySkillId: Record<string, boolean>;
}

const initialState: SkillState = {
  latestVersionBySkillId: {},
  loadingBySkillId: {},
};

export const fetchLatestSkillVersionBySkillId = createAsyncThunk(
  "skill/fetchLatestSkillVersionBySkillId",
  async ({ skillId }: { skillId: string }) => {
    const currentSkillId = String(skillId || "").trim();
    if (!currentSkillId) {
      return {
        skillId: currentSkillId,
        latestSkillVersion: null as SkillLatestVersion | null,
        latestVersionBySkillId: {} as Record<string, SkillLatestVersion>,
      };
    }
    try {
      const resp = await $.get<SkillLatestVersion[]>(
        "/auth/skills/my-latest-versions",
      );
      if (!resp.isOk) {
        return {
          skillId: currentSkillId,
          latestSkillVersion: null as SkillLatestVersion | null,
          latestVersionBySkillId: {} as Record<string, SkillLatestVersion>,
        };
      }
      const nestedList =
        resp.data && typeof resp.data === "object"
          ? (resp.data as ListResponseData<SkillLatestVersion>).data
          : undefined;

      const list = Array.isArray(resp.data)
        ? resp.data
        : Array.isArray(nestedList)
          ? nestedList
          : [];
      const latestVersionBySkillId = list.reduce<
        Record<string, SkillLatestVersion>
      >((acc, item) => {
        const itemSkillId = String(item.skill_id || "").trim();
        if (!itemSkillId) return acc;
        acc[itemSkillId] = item;
        return acc;
      }, {});
      const latestSkillVersion = latestVersionBySkillId[currentSkillId] || null;
      return {
        skillId: currentSkillId,
        latestSkillVersion,
        latestVersionBySkillId,
      };
    } catch (e) {
      return {
        skillId: currentSkillId,
        latestSkillVersion: null as SkillLatestVersion | null,
        latestVersionBySkillId: {} as Record<string, SkillLatestVersion>,
      };
    }
  },
);

const skillSlice = createSlice({
  name: "skill",
  initialState,
  reducers: {
    setLatestSkillVersion: (
      state,
      action: {
        payload: {
          skillId: string;
          latestSkillVersion: SkillLatestVersion | null;
        };
      },
    ) => {
      const skillId = String(action.payload.skillId || "").trim();
      if (!skillId) return;
      state.latestVersionBySkillId[skillId] = action.payload.latestSkillVersion;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchLatestSkillVersionBySkillId.pending, (state, action) => {
        const skillId = String(action.meta.arg.skillId || "").trim();
        if (!skillId) return;
        state.loadingBySkillId[skillId] = true;
      })
      .addCase(fetchLatestSkillVersionBySkillId.fulfilled, (state, action) => {
        const skillId = String(action.payload.skillId || "").trim();
        if (!skillId) return;
        state.loadingBySkillId[skillId] = false;
        state.latestVersionBySkillId = {
          ...state.latestVersionBySkillId,
          ...action.payload.latestVersionBySkillId,
        };
        state.latestVersionBySkillId[skillId] =
          action.payload.latestSkillVersion;
      })
      .addCase(fetchLatestSkillVersionBySkillId.rejected, (state, action) => {
        const skillId = String(action.meta.arg.skillId || "").trim();
        if (!skillId) return;
        state.loadingBySkillId[skillId] = false;
        state.latestVersionBySkillId[skillId] = null;
      });
  },
});

export const { setLatestSkillVersion } = skillSlice.actions;
export default skillSlice.reducer;
