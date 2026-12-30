import React, { useEffect, useMemo } from "react";
import styles from "./Menus.less";
import classnames from "classnames";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { Menu } from "./componets";
import UpdateNotifier from "./UpdateNotifier";
import FfmpegNotifier from "./FfmpegNotifier";
import { cloneDeep } from "lodash";
import { onFetchWorkspace } from "reducers/frame/workspaceSlice";
import { onDoAction } from "reducers/frame/actionSlice";
import {
  onCloseFind,
  onFindNext,
  onFindPrev,
} from "reducers/frame/findSlice";

/**
 * Merge plugin menus with frame menus.
 * If a plugin menu id matches a frame menu id, merge items.
 * Otherwise, add as a new menu entry.
 * Sort menus by sortingWeight desc.
 */
function mergeMenus(
  frameMenus: FrameState.Menu[],
  pluginMenus: FrameState.Menu[],
): FrameState.Menu[] {
  if (!pluginMenus || pluginMenus.length === 0) return frameMenus;
  const merged = cloneDeep(frameMenus);
  const menuMap = new Map<string, FrameState.Menu>();
  for (const m of merged) {
    menuMap.set(m.id, m);
  }
  for (const pm of pluginMenus) {
    const existing = menuMap.get(pm.id);
    if (existing) {
      // Merge items and sort by sortingWeight desc
      const allItems = [...(existing.items || []), ...(pm.items || [])];
      allItems.sort((a, b) => (b.sortingWeight || 0) - (a.sortingWeight || 0));
      existing.items = allItems;
    } else {
      const newMenu = { ...pm };
      merged.push(newMenu);
      menuMap.set(newMenu.id, newMenu);
    }
  }
  merged.sort((a, b) => (b.sortingWeight || 0) - (a.sortingWeight || 0));
  return merged;
}

// 路径比较key（去尾部分隔符+小写，兼容Windows大小写不敏感）
const folderKey = (path: string) =>
  path.replace(/[\\/]+$/, "").toLowerCase();

/**
 * 将最近打开的工作区注入文件菜单（VSCode 风格 Recent 列表）。
 * 当前工作区置顶并打勾标记，点击项触发切换工作区。
 */
function injectRecentWorkspaces(
  menus: FrameState.Menu[],
  workspace: { folder: string; recents: string[] },
): FrameState.Menu[] {
  if (!workspace.folder) return menus;
  const recents = [...(workspace.recents || [])];
  if (
    !recents.some((p) => folderKey(p) === folderKey(workspace.folder))
  ) {
    recents.unshift(workspace.folder);
  }
  return menus.map((menu) => {
    if (menu.id !== "tFile") return menu;
    const items = [...(menu.items || [])];
    const openIndex = items.findIndex(
      (it) => it.action === "menu_const_openWorkspace",
    );
    if (openIndex < 0) return menu;
    const recentItems: FrameState.MenuItem[] = recents.map((path) => ({
      name: path,
      nameCn: path,
      nameEn: path,
      type: "item",
      sortingWeight: 0,
      description:
        folderKey(path) === folderKey(workspace.folder) ? "✓" : "",
      action: "menu_const_switchWorkspace",
      params: { path },
    }));
    items.splice(
      openIndex + 1,
      0,
      { type: "divider", sortingWeight: 0 },
      ...recentItems,
      { type: "divider", sortingWeight: 0 },
    );
    return { ...menu, items };
  });
}

// 头部菜单
const Menus = () => {
  const frameMenus = useAppSelector((state) => state.frame.menus);
  const activeApps = useAppSelector((state) => state.app.activeApps);
  const workspace = useAppSelector((state) => state.workspace);
  const findVisible = useAppSelector((state) => state.pageFind.visible);
  const dispatch = useAppDispatch();
  const findVisibleRef = React.useRef(findVisible);
  findVisibleRef.current = findVisible;

  // 加载当前工作区与最近打开列表（用于文件菜单的 Recent 区域）
  useEffect(() => {
    if (!workspace.loaded) {
      dispatch(onFetchWorkspace());
    }
  }, [workspace.loaded, dispatch]);

  // 全局菜单快捷键：新建文件 Ctrl+N；新建窗口 Ctrl+Shift+N；查找 Ctrl+F
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;

      if (mod && key === "f" && !event.altKey && !event.shiftKey) {
        // 输入框内仍允许打开页内查找（与 VS Code 一致），阻止浏览器原生查找
        event.preventDefault();
        dispatch(onDoAction({ actionId: "menu_const_find" }));
        return;
      }

      if (key === "escape") {
        if (findVisibleRef.current) {
          event.preventDefault();
          dispatch(onCloseFind());
        }
        return;
      }

      if (key === "f3" && findVisibleRef.current) {
        event.preventDefault();
        if (event.shiftKey) {
          dispatch(onFindPrev());
        } else {
          dispatch(onFindNext());
        }
        return;
      }

      if (!(mod && key === "n")) {
        return;
      }
      event.preventDefault();
      if (event.shiftKey) {
        dispatch(onDoAction({ actionId: "menu_const_newWindow" }));
        return;
      }
      dispatch(onDoAction({ actionId: "menu_const_newFile" }));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [dispatch]);

  // Collect all plugin menus from all active apps
  const allPluginMenus = useMemo(() => {
    const result: FrameState.Menu[] = [];
    for (const app of activeApps) {
      if (app.menus && app.menus.length > 0) {
        result.push(...app.menus);
      }
    }
    return result;
  }, [activeApps]);

  // Merge frame menus with plugin menus, then inject recent workspaces
  const menus = useMemo(() => {
    const merged = mergeMenus(frameMenus, allPluginMenus);
    return injectRecentWorkspaces(merged, workspace);
  }, [frameMenus, allPluginMenus, workspace]);

  return (
    <div
      className={classnames(styles.container)}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <UpdateNotifier />
      <FfmpegNotifier />
      {menus.map((menu, index) => {
        return <Menu key={menu.name + index} menu={menu}></Menu>;
      })}
    </div>
  );
};

export default Menus;
