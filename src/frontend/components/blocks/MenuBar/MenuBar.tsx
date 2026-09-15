import React, { useEffect, useMemo } from "react";
import styles from "./MenuBar.less";
import classNames from "classnames";
import { BlockFrame } from "../";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { useSafeState } from "ahooks";
import { maxBy } from "lodash";
import { MenuContent, MenuHeader } from "./components";
import { onDoAction } from "reducers/frame/actionSlice";
import { onUpdateBlock } from "reducers/board/boardSlice";

interface MenuBarProps {
  item: Block.Item;
  inConfig?: boolean;
}

const mergeMenus = (
  sysMenus: FrameState.Menu[],
  customMenus: BlockOptions.HeaderMenu[] | undefined,
) => {
  const sysList = sysMenus || [];
  const customList = customMenus || [];
  const customMap = new Map<string, BlockOptions.HeaderMenu>();
  customList.forEach((m) => {
    const id = String(m?.id || "").trim();
    if (!id) return;
    customMap.set(id, m);
  });

  const mergedSysMenus: FrameState.Menu[] = sysList
    .map((m) => {
      const id = String(m?.id || "").trim();
      if (!id) return undefined;
      const custom = customMap.get(id);
      if (!custom) return m;
      return {
        ...m,
        id,
        name: String(custom.name || "").trim() ? custom.name : m.name,
        sortingWeight:
          typeof custom.sortingWeight === "number"
            ? custom.sortingWeight
            : m.sortingWeight,
        items: [...(m.items || []), ...(custom.items || [])],
      };
    })
    .filter((m): m is FrameState.Menu => !!m);

  const extraCustomMenus: FrameState.Menu[] = customList
    .filter((m) => {
      const id = String(m?.id || "").trim();
      if (!id) return false;
      return !sysList.some((s) => s.id === id);
    })
    .map((m) => m as FrameState.Menu);

  return [...mergedSysMenus, ...extraCustomMenus].sort(
    (a, b) => (b.sortingWeight || 0) - (a.sortingWeight || 0),
  );
};

const MenuBar = (props: MenuBarProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const sysMenus = useAppSelector((state) => state.frame.menus);
  const customMenus = item.options?.menuBar?.customMenus || [];

  const menus = useMemo(() => {
    return mergeMenus(sysMenus, customMenus);
  }, [customMenus, sysMenus]);

  const defaultMenuId = useMemo(() => {
    const top = maxBy(menus, (m) => m.sortingWeight || 0);
    return top?.id || menus?.[0]?.id || "";
  }, [menus]);

  const [activeMenuId, setActiveMenuId] = useSafeState(defaultMenuId);

  useEffect(() => {
    if (!defaultMenuId) return;
    if (!activeMenuId) {
      setActiveMenuId(defaultMenuId);
      return;
    }
    if (!menus.some((m) => m.id === activeMenuId)) {
      setActiveMenuId(defaultMenuId);
    }
  }, [activeMenuId, defaultMenuId, menus, setActiveMenuId]);

  const activeMenu = useMemo(() => {
    return menus.find((m) => m.id === activeMenuId) || menus[0];
  }, [activeMenuId, menus]);

  const activeCustomMenu = useMemo(() => {
    const menuId = String(activeMenu?.id || "").trim();
    if (!menuId) return undefined;
    return customMenus.find((m) => m.id === menuId);
  }, [activeMenu?.id, customMenus]);

  const customItemSet = useMemo(() => {
    const set = new Set<FrameState.MenuItem>();
    const walk = (items: FrameState.MenuItem[] | undefined) => {
      (items || []).forEach((it) => {
        set.add(it);
        if (it.items && it.items.length) {
          walk(it.items);
        }
      });
    };
    walk(activeCustomMenu?.items);
    return set;
  }, [activeCustomMenu?.items]);

  const allowedEditCustomMenuIds = useMemo(() => {
    const sysIds = new Set(sysMenus.map((m) => m.id));
    return customMenus.filter((m) => !sysIds.has(m.id)).map((m) => m.id);
  }, [customMenus, sysMenus]);

  const handleDoAction = (actionId?: string) => {
    const id = String(actionId || "").trim();
    if (!id) return;
    dispatch(onDoAction({ actionId: id, params: {} }));
  };

  const handleAddMenu = (menu: FrameState.Menu) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        menuBar: {
          ...item.options?.menuBar,
          customMenus: [...customMenus, menu],
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
    setActiveMenuId(menu.id);
  };

  const handleEditMenu = (oldMenuId: string, menu: FrameState.Menu) => {
    const nextCustomMenus = customMenus.map((m) => {
      if (m.id === oldMenuId) return menu;
      return m;
    });
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        menuBar: {
          ...item.options?.menuBar,
          customMenus: nextCustomMenus,
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
    if (activeMenuId === oldMenuId) {
      setActiveMenuId(menu.id);
    }
  };

  const handleDeleteMenu = (menuId: string) => {
    const nextCustomMenus = customMenus.filter((m) => m.id !== menuId);
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        menuBar: {
          ...item.options?.menuBar,
          customMenus: nextCustomMenus,
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
    if (activeMenuId === menuId) {
      setActiveMenuId("");
    }
  };

  const insertMenuItem = (
    items: FrameState.MenuItem[],
    parentRef: FrameState.MenuItem | null,
    menuItem: FrameState.MenuItem,
  ): { items: FrameState.MenuItem[]; inserted: boolean } => {
    if (!parentRef) {
      return { items: [...items, menuItem], inserted: true };
    }
    let inserted = false;
    const nextItems = items.map((it) => {
      if (it === parentRef) {
        inserted = true;
        return { ...it, items: [...(it.items || []), menuItem] };
      }
      if (!inserted && it.items && it.items.length) {
        const next = insertMenuItem(it.items, parentRef, menuItem);
        if (next.inserted) {
          inserted = true;
          return { ...it, items: next.items };
        }
      }
      return it;
    });
    return { items: nextItems, inserted };
  };

  const removeMenuItem = (
    items: FrameState.MenuItem[],
    targetItem: FrameState.MenuItem,
  ): { items: FrameState.MenuItem[]; removed: boolean } => {
    let removed = false;
    const nextItems = items
      .filter((it) => {
        if (it === targetItem) {
          removed = true;
          return false;
        }
        return true;
      })
      .map((it) => {
        if (!removed && it.items && it.items.length) {
          const next = removeMenuItem(it.items, targetItem);
          if (next.removed) {
            removed = true;
            return { ...it, items: next.items };
          }
        }
        return it;
      });
    return { items: nextItems, removed };
  };

  const handleAddSubmenu = (
    parent: FrameState.MenuItem | null,
    menuItem: FrameState.MenuItem,
  ) => {
    const menuId = String(activeMenu?.id || "").trim();
    if (!menuId) return;
    const existCustom = customMenus.find((m) => m.id === menuId);
    const baseItems = existCustom?.items || [];
    const inserted = insertMenuItem(baseItems, parent, menuItem);
    const nextItems = inserted.inserted
      ? inserted.items
      : [...baseItems, menuItem];

    const nextCustomMenus = existCustom
      ? customMenus.map((m) => {
          if (m.id !== menuId) return m;
          return { ...m, items: nextItems };
        })
      : [
          ...customMenus,
          {
            id: menuId,
            name: activeMenu?.name || menuId,
            sortingWeight: activeMenu?.sortingWeight || 0,
            items: [menuItem],
          },
        ];
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        menuBar: {
          ...item.options?.menuBar,
          customMenus: nextCustomMenus,
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  const handleDeleteSubmenu = (menuItem: FrameState.MenuItem) => {
    const menuId = String(activeMenu?.id || "").trim();
    if (!menuId) return;
    const existCustom = customMenus.find((m) => m.id === menuId);
    if (!existCustom) return;

    const baseItems = existCustom.items || [];
    const removed = removeMenuItem(baseItems, menuItem);
    if (!removed.removed) return;

    const nextCustomMenus = customMenus.map((m) => {
      if (m.id !== menuId) return m;
      return { ...m, items: removed.items };
    });

    const newItem: Block.Item = {
      ...item,
      options: {
        ...item.options,
        menuBar: {
          ...item.options?.menuBar,
          customMenus: nextCustomMenus,
        },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <div className={classNames(styles.container)}>
        <div className={styles.header}>
          <MenuHeader
            menus={menus}
            customMenuIds={allowedEditCustomMenuIds}
            activeMenuId={activeMenu?.id || ""}
            onChangeActiveMenuId={(menuId) => setActiveMenuId(menuId)}
            onAddMenu={handleAddMenu}
            onEditMenu={handleEditMenu}
            onDeleteMenu={handleDeleteMenu}
          />
        </div>
        <div className={styles.content}>
          <MenuContent
            menu={activeMenu}
            onDoAction={handleDoAction}
            onAddSubmenu={handleAddSubmenu}
            onDeleteSubmenu={handleDeleteSubmenu}
            customItemSet={customItemSet}
          />
        </div>
      </div>
    </BlockFrame>
  );
};

export default MenuBar;
