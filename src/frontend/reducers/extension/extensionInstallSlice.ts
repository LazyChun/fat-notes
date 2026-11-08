/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:30:47
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:30:47
 */
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

interface InstallExtensionPayload {
  extensionName: string;
  extensionDescription?: string;
  extensionType: string;
  extensionId: string;
  downloadUrl: string;
  fallbackDownloadUrl?: string;
  versionId: string;
  version: string;
}

interface UninstallExtensionPayload {
  extensionType: string;
  extensionId: string;
}

interface GetInstallInfoPayload {
  extensionType?: string;
  extensionTypes?: string[];
  extensionId?: string;
}

interface UpdateExtensionPayload extends InstallExtensionPayload {}

interface ToggleExtensionActivePayload {
  extensionType: string;
  extensionId: string;
  active: boolean;
}

interface InstallInfoItem {
  extensionId: string;
  extensionType: string;
  versionId?: string;
  version?: string;
  installPath?: string;
  active?: boolean;
}

type ExtensionOperation = "install" | "uninstall" | "update" | "toggle";

interface ExtensionInstallState {
  operatingByExtensionId: Record<string, ExtensionOperation | false>;
  queryingInstallInfo: boolean;
  installInfoByExtensionId: Record<string, InstallInfoItem>;
  errorByExtensionId: Record<string, string>;
}

const initialState: ExtensionInstallState = {
  operatingByExtensionId: {},
  queryingInstallInfo: false,
  installInfoByExtensionId: {},
  errorByExtensionId: {},
};

const normalizeInstallInfoItem = (
  item: unknown,
  fallbackType: string,
): InstallInfoItem | null => {
  if (!item || typeof item !== "object") return null;
  const data = item as Record<string, unknown>;
  const extensionId = String(data.extensionId || "").trim();
  if (!extensionId) return null;
  return {
    extensionId,
    extensionType: String(data.extensionType || fallbackType || "").trim(),
    versionId: String(data.versionId || "").trim(),
    version: String(data.version || "").trim(),
    installPath: String(data.installPath || "").trim(),
    active:
      typeof data.active === "boolean"
        ? data.active
        : String(data.active || "").trim() === "true",
  };
};

export const installExtension = createAsyncThunk(
  "extensionInstall/installExtension",
  async (payload: InstallExtensionPayload) => {
    const resp = await $.post<{
      success?: boolean;
      extensionId?: string;
    }>("app/extension/installExtension", payload);

    if (!resp.isOk) {
      throw new Error(resp.message || "安装失败");
    }

    return {
      extensionId: String(
        resp.data?.extensionId || payload.extensionId || "",
      ).trim(),
      installInfo: normalizeInstallInfoItem(
        resp.data || {},
        payload.extensionType,
      ),
    };
  },
);

export const uninstallExtension = createAsyncThunk(
  "extensionInstall/uninstallExtension",
  async (payload: UninstallExtensionPayload) => {
    const resp = await $.post<{
      success?: boolean;
      extensionId?: string;
    }>("app/extension/uninstallExtension", payload);

    if (!resp.isOk) {
      throw new Error(resp.message || "卸载失败");
    }

    return {
      extensionId: String(
        resp.data?.extensionId || payload.extensionId || "",
      ).trim(),
    };
  },
);

export const getInstallInfo = createAsyncThunk(
  "extensionInstall/getInstallInfo",
  async (payload: GetInstallInfoPayload) => {
    const extensionTypes =
      Array.isArray(payload.extensionTypes) && payload.extensionTypes.length > 0
        ? payload.extensionTypes
        : payload.extensionType
          ? [payload.extensionType]
          : [];
    const resp = await $.post<{
      installInfoByType?: Record<string, unknown[]>;
    }>("app/extension/getInstallInfo", {
      extensionTypes,
      extensionId: payload.extensionId,
    });

    if (!resp.isOk) {
      throw new Error(resp.message || "查询安装信息失败");
    }

    const installInfoByType = resp.data?.installInfoByType || {};
    const installInfoList: InstallInfoItem[] = [];
    Object.entries(installInfoByType).forEach(([extensionType, list]) => {
      if (!Array.isArray(list)) return;
      list.forEach((item) => {
        const normalized = normalizeInstallInfoItem(item, extensionType);
        if (normalized) {
          installInfoList.push(normalized);
        }
      });
    });
    return {
      extensionTypes,
      extensionId: String(payload.extensionId || "").trim(),
      installInfoList,
    };
  },
);

export const updateExtension = createAsyncThunk(
  "extensionInstall/updateExtension",
  async (payload: UpdateExtensionPayload) => {
    const resp = await $.post<{
      success?: boolean;
      extensionId?: string;
      extensionType?: string;
      versionId?: string;
      version?: string;
      installPath?: string;
      active?: boolean;
    }>("app/extension/updateExtension", payload);

    if (!resp.isOk) {
      throw new Error(resp.message || "更新失败");
    }

    return {
      extensionId: String(
        resp.data?.extensionId || payload.extensionId || "",
      ).trim(),
      installInfo: normalizeInstallInfoItem(
        {
          extensionId: resp.data?.extensionId || payload.extensionId,
          extensionType: resp.data?.extensionType || payload.extensionType,
          versionId: resp.data?.versionId || payload.versionId,
          version: resp.data?.version || payload.version,
          installPath: resp.data?.installPath || "",
          active:
            typeof resp.data?.active === "boolean" ? resp.data?.active : true,
        },
        payload.extensionType,
      ),
    };
  },
);

export const toggleExtensionActive = createAsyncThunk(
  "extensionInstall/toggleExtensionActive",
  async (payload: ToggleExtensionActivePayload) => {
    const resp = await $.post<{
      success?: boolean;
      extensionId?: string;
      active?: boolean;
    }>("app/extension/toggleExtensionActive", payload);

    if (!resp.isOk) {
      throw new Error(resp.message || "状态更新失败");
    }

    return {
      extensionId: String(
        resp.data?.extensionId || payload.extensionId || "",
      ).trim(),
      active:
        typeof resp.data?.active === "boolean"
          ? resp.data.active
          : payload.active,
    };
  },
);

const extensionInstallSlice = createSlice({
  name: "extensionInstall",
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(installExtension.pending, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = "install";
        state.errorByExtensionId[extensionId] = "";
      })
      .addCase(installExtension.fulfilled, (state, action) => {
        const extensionId = String(action.payload.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        if (action.payload.installInfo) {
          state.installInfoByExtensionId[extensionId] =
            action.payload.installInfo;
        }
      })
      .addCase(installExtension.rejected, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        state.errorByExtensionId[extensionId] =
          action.error.message || "安装失败";
      })
      .addCase(uninstallExtension.pending, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = "uninstall";
        state.errorByExtensionId[extensionId] = "";
      })
      .addCase(uninstallExtension.fulfilled, (state, action) => {
        const extensionId = String(action.payload.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        delete state.installInfoByExtensionId[extensionId];
      })
      .addCase(uninstallExtension.rejected, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        state.errorByExtensionId[extensionId] =
          action.error.message || "卸载失败";
      })
      .addCase(getInstallInfo.pending, (state) => {
        state.queryingInstallInfo = true;
      })
      .addCase(getInstallInfo.fulfilled, (state, action) => {
        state.queryingInstallInfo = false;
        const installInfoList = action.payload.installInfoList || [];
        const targetId = String(action.payload.extensionId || "").trim();
        // 按单个插件刷新时，后端只返回这一条。不能按类型整表替换，
        // 否则同类型的其他已安装插件会从状态里消失，卡片变成「未安装」。
        if (targetId) {
          const matched = installInfoList.find(
            (item) => String(item.extensionId || "").trim() === targetId,
          );
          if (matched) {
            state.installInfoByExtensionId[targetId] = matched;
          } else {
            delete state.installInfoByExtensionId[targetId];
          }
          return;
        }
        const queriedTypes = new Set(action.payload.extensionTypes || []);
        const nextMap: Record<string, InstallInfoItem> = {};
        Object.entries(state.installInfoByExtensionId).forEach(
          ([extensionId, installInfo]) => {
            if (
              !queriedTypes.has(String(installInfo.extensionType || "").trim())
            ) {
              nextMap[extensionId] = installInfo;
            }
          },
        );
        installInfoList.forEach((item) => {
          const extensionId = String(item.extensionId || "").trim();
          if (!extensionId) return;
          nextMap[extensionId] = item;
        });
        state.installInfoByExtensionId = nextMap;
      })
      .addCase(getInstallInfo.rejected, (state) => {
        state.queryingInstallInfo = false;
      })
      .addCase(updateExtension.pending, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = "update";
        state.errorByExtensionId[extensionId] = "";
      })
      .addCase(updateExtension.fulfilled, (state, action) => {
        const extensionId = String(action.payload.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        if (action.payload.installInfo) {
          state.installInfoByExtensionId[extensionId] =
            action.payload.installInfo;
        }
      })
      .addCase(updateExtension.rejected, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        state.errorByExtensionId[extensionId] =
          action.error.message || "更新失败";
      })
      .addCase(toggleExtensionActive.pending, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = "toggle";
        state.errorByExtensionId[extensionId] = "";
      })
      .addCase(toggleExtensionActive.fulfilled, (state, action) => {
        const extensionId = String(action.payload.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        if (!state.installInfoByExtensionId[extensionId]) return;
        state.installInfoByExtensionId[extensionId].active =
          action.payload.active;
      })
      .addCase(toggleExtensionActive.rejected, (state, action) => {
        const extensionId = String(action.meta.arg.extensionId || "").trim();
        if (!extensionId) return;
        state.operatingByExtensionId[extensionId] = false;
        state.errorByExtensionId[extensionId] =
          action.error.message || "状态更新失败";
      });
  },
});

export default extensionInstallSlice.reducer;
