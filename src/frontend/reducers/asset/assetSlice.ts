/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:24:11
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:24:11
 */
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface ClipboardAsset {
  guid: string;
  type: "copy" | "cut";
}

export interface AssetState {
  activeAssetCategory: string | null;
  expandedCategories: string[];
  categories: Asset.Category[];
  clipboardAsset: ClipboardAsset | null;
}

const initialState: AssetState = {
  activeAssetCategory: null,
  expandedCategories: [],
  categories: [],
  clipboardAsset: null,
};

export const assetSlice = createSlice({
  name: "asset",
  initialState,
  reducers: {
    setActiveAssetCategory: (state, action: PayloadAction<string | null>) => {
      state.activeAssetCategory = action.payload;
    },
    setExpandedCategories: (state, action: PayloadAction<string[]>) => {
      state.expandedCategories = action.payload;
    },
    setCategories: (state, action: PayloadAction<Asset.Category[]>) => {
      state.categories = action.payload;
    },
    setClipboardAsset: (
      state,
      action: PayloadAction<ClipboardAsset | null>,
    ) => {
      state.clipboardAsset = action.payload;
    },
  },
});

export const {
  setActiveAssetCategory,
  setExpandedCategories,
  setCategories,
  setClipboardAsset,
} = assetSlice.actions;

export const fetchAssetCategories = () =>
  $.post<Asset.Category[]>("/app/asset/categories");
export const deleteAssetCategory = (id: string) =>
  $.post<void>("/app/asset/category/delete", { id });
export const saveAssetCategory = (payload: Partial<Asset.Category>) =>
  $.post<Asset.Category>("/app/asset/category", payload);
export const fetchAssetList = (payload: {
  category_id?: string;
  file_type?: string[];
  keyword?: string;
  tags?: string[];
  page?: number;
  page_size?: number;
}) => $.post<{ list: Asset.Item[] }>("/app/asset/list", payload);
export const uploadAsset = (formData: FormData) =>
  $.post("/app/asset/upload", formData);
export const refreshAssetRepository = (payload: { category_id?: string }) =>
  $.post<{ revision: number }>("/app/asset/refresh", payload);
export const fetchAssetRevision = (payload: { category_id?: string }) =>
  $.post<{ revision: number }>("/app/asset/revision", payload);
export const deleteAsset = (guid: string) =>
  $.post<void>("/app/asset/delete", { guid });
export const renameAsset = (guid: string, new_name: string) =>
  $.post<void>("/app/asset/rename", { guid, new_name });
export const updateAsset = (
  guid: string,
  payload: { description?: string; tags?: string[] },
) => $.put<void>(`/app/asset/${guid}`, payload);
export const copyAsset = (guid: string) =>
  $.post<void>("/app/asset/copy", { guid });
export const cutAsset = (guid: string) =>
  $.post<void>("/app/asset/cut", { guid });
export const pasteAsset = (payload: {
  category_id: string;
  target_folder?: string;
}) => $.post<{ copied: number }>("/app/asset/paste", payload);
export const createAssetFolder = (payload: {
  category_id: string;
  target_folder?: string;
  folder_name: string;
}) => $.post<void>("/app/asset/new_folder", payload);
export const moveAsset = (guid: string, target_folder: string) =>
  $.post<void>("/app/asset/move", { guid, target_folder });

export default assetSlice.reducer;
