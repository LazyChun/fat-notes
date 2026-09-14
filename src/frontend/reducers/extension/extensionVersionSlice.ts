import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface ListResponseData<T> {
  data?: T[];
}

interface ExtensionVersionState {
  latestVersionByExtensionId: Record<string, Extension.Version | null>;
  loadingByExtensionId: Record<string, boolean>;
}

const initialState: ExtensionVersionState = {
  latestVersionByExtensionId: {},
  loadingByExtensionId: {},
};

const normalizeVersionCustomTags = (
  version: Extension.Version,
): Extension.Version => {
  const customTags = version.extension?.custom_tags;
  if (!version.extension || !customTags || Array.isArray(customTags)) {
    return version;
  }
  try {
    const parsed = JSON.parse(customTags);
    return {
      ...version,
      extension: {
        ...version.extension,
        custom_tags: Array.isArray(parsed) ? parsed : [],
      },
    };
  } catch (e) {
    return {
      ...version,
      extension: {
        ...version.extension,
        custom_tags: [],
      },
    };
  }
};

const buildLatestVersionMap = (list: Extension.Version[]) => {
  return list.reduce<Record<string, Extension.Version>>((acc, item) => {
    const extensionId = String(item.extension_id || "").trim();
    if (!extensionId) return acc;
    acc[extensionId] = normalizeVersionCustomTags(item);
    return acc;
  }, {});
};

export const fetchLatestExtensionVersionByExtensionId = createAsyncThunk(
  "extensionVersion/fetchLatestExtensionVersionByExtensionId",
  async ({
    extensionId,
    type,
  }: {
    extensionId: string;
    type: "app" | "flow" | "func" | "skill" | "theme" | string;
  }) => {
    const currentExtensionId = String(extensionId || "").trim();
    const currentType = String(type || "").trim();
    if (!currentExtensionId || !currentType) {
      return {
        extensionId: currentExtensionId,
        latestVersion: null as Extension.Version | null,
        latestVersionByExtensionId: {} as Record<string, Extension.Version>,
      };
    }
    try {
      const resp = await $.get<Extension.Version[]>(
        `/auth/extensions/my-latest-versions?type=${encodeURIComponent(currentType)}`,
      );
      if (!resp.isOk) {
        return {
          extensionId: currentExtensionId,
          latestVersion: null as Extension.Version | null,
          latestVersionByExtensionId: {} as Record<string, Extension.Version>,
        };
      }
      const nestedList =
        resp.data && typeof resp.data === "object"
          ? (resp.data as ListResponseData<Extension.Version>).data
          : undefined;
      const list = Array.isArray(resp.data)
        ? resp.data
        : Array.isArray(nestedList)
          ? nestedList
          : [];
      const latestVersionByExtensionId = buildLatestVersionMap(list);
      const latestVersion =
        latestVersionByExtensionId[currentExtensionId] || null;
      return {
        extensionId: currentExtensionId,
        latestVersion,
        latestVersionByExtensionId,
      };
    } catch (e) {
      return {
        extensionId: currentExtensionId,
        latestVersion: null as Extension.Version | null,
        latestVersionByExtensionId: {} as Record<string, Extension.Version>,
      };
    }
  },
);

const extensionVersionSlice = createSlice({
  name: "extensionVersion",
  initialState,
  reducers: {
    setLatestExtensionVersion: (
      state,
      action: {
        payload: {
          extensionId: string;
          latestVersion: Extension.Version | null;
        };
      },
    ) => {
      const extensionId = String(action.payload.extensionId || "").trim();
      if (!extensionId) return;
      state.latestVersionByExtensionId[extensionId] =
        action.payload.latestVersion;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(
        fetchLatestExtensionVersionByExtensionId.pending,
        (state, action) => {
          const extensionId = String(action.meta.arg.extensionId || "").trim();
          if (!extensionId) return;
          state.loadingByExtensionId[extensionId] = true;
        },
      )
      .addCase(
        fetchLatestExtensionVersionByExtensionId.fulfilled,
        (state, action) => {
          const extensionId = String(action.payload.extensionId || "").trim();
          if (!extensionId) return;
          state.loadingByExtensionId[extensionId] = false;
          state.latestVersionByExtensionId = {
            ...state.latestVersionByExtensionId,
            ...action.payload.latestVersionByExtensionId,
          };
          state.latestVersionByExtensionId[extensionId] =
            action.payload.latestVersion;
        },
      )
      .addCase(
        fetchLatestExtensionVersionByExtensionId.rejected,
        (state, action) => {
          const extensionId = String(action.meta.arg.extensionId || "").trim();
          if (!extensionId) return;
          state.loadingByExtensionId[extensionId] = false;
          state.latestVersionByExtensionId[extensionId] = null;
        },
      );
  },
});

export const { setLatestExtensionVersion } = extensionVersionSlice.actions;
export default extensionVersionSlice.reducer;
