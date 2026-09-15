import React, { useState, useEffect } from "react";
import styles from "./MenusBar.less";
import classnames from "classnames";
import { MenuItem } from "../";
import { PluginItem } from "./components";
import { IconType, ActiveMenuType } from "enums";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  onActiveMenu,
  onSetHiddenActivityBarMenus,
  onSetActivityBarMenuOrder,
} from "reducers/frame/frameSlice";
import { useI18n } from "hooks";
import { ActivityBarSlot } from "components";
import { ActivityBarContextMenu } from "./components";
import { getActivityBarItemsWithPluginId } from "@/pluginSdk/registry";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

interface MenusBarProps {
  inLeft: boolean;
}

// 主菜单配置列表
const mainMenuItems = [
  {
    key: ActiveMenuType.Files,
    iconType: IconType.FILES,
    labelKey: "common.main.menu.file.hint",
  },
  {
    key: ActiveMenuType.Search,
    iconType: IconType.SEARCH,
    labelKey: "common.main.menu.search.hint",
  },
  {
    key: ActiveMenuType.Database,
    iconType: IconType.DATABASE,
    labelKey: "common.main.menu.database.hint",
  },
  {
    key: ActiveMenuType.EXTENSION,
    iconType: IconType.EXTENSIONS,
    labelKey: "common.main.menu.extension.hint",
  },
  {
    key: ActiveMenuType.TOOLS,
    iconType: IconType.TOOLS,
    labelKey: "common.main.menu.tool.hint",
  },
  {
    key: ActiveMenuType.ASSET,
    iconType: IconType.FILE_MEDIA,
    labelKey: "common.main.menu.asset.hint",
  },
  {
    key: ActiveMenuType.RUN,
    iconType: IconType.RUN_ALL,
    labelKey: "common.main.menu.run.hint",
  },
];

interface SortableMenuItemProps {
  id: string;
  children: React.ReactNode;
}

const SortableMenuItem: React.FC<SortableMenuItemProps> = ({
  id,
  children,
}) => {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.3 : 1,
    zIndex: isDragging ? 999 : "auto",
  };

  return (
    <div ref={setNodeRef} style={style} {...attributes} {...listeners}>
      {children}
    </div>
  );
};

// 主菜单栏
const MenusBar = (props: MenusBarProps) => {
  const { inLeft } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const activeApps = useAppSelector((state) => state.app.activeApps);
  const bespokePlugins = useAppSelector((state) => state.bespokePlugin.plugins);

  // 隐藏的菜单项列表（从 Redux 读取）
  const hiddenMenus = useAppSelector(
    (state) => state.frame.hiddenActivityBarMenus || [],
  );
  // 菜单排序（从 Redux 读取）
  const menuOrder = useAppSelector(
    (state) => state.frame.activityBarMenuOrder || [],
  );
  const [contextMenuTarget, setContextMenuTarget] = useState<{
    title?: string;
    menuKey?: string;
  }>({});
  const [activeId, setActiveId] = useState<string | null>(null);

  // 初始化加载配置
  useEffect(() => {
    loadHiddenMenus();
    loadMenuOrder();
  }, []);

  // 加载隐藏菜单配置
  const loadHiddenMenus = async () => {
    try {
      const resp = await $.get<string[]>(
        "app/layout/getHiddenActivityBarMenus",
      );
      if (resp.isOk && resp.data) {
        dispatch(onSetHiddenActivityBarMenus(resp.data));
      }
    } catch (error) {
      console.error("Failed to load hidden menus:", error);
    }
  };

  // 加载菜单排序配置
  const loadMenuOrder = async () => {
    try {
      const resp = await $.get<string[]>("app/layout/getActivityBarMenuOrder");
      if (resp.isOk && resp.data) {
        dispatch(onSetActivityBarMenuOrder(resp.data));
      }
    } catch (error) {
      console.error("Failed to load menu order:", error);
    }
  };

  // 保存隐藏菜单配置
  const saveHiddenMenus = async (menus: string[]) => {
    try {
      await $.post("app/layout/saveHiddenActivityBarMenus", menus);
    } catch (error) {
      console.error("Failed to save hidden menus:", error);
    }
  };

  // 保存菜单排序配置
  const saveMenuOrder = async (order: string[]) => {
    try {
      await $.post("app/layout/saveActivityBarMenuOrder", order);
    } catch (error) {
      console.error("Failed to save menu order:", error);
    }
  };

  // 切换菜单项显示/隐藏
  const handleToggleMenu = async (menuKey: string) => {
    const newHiddenMenus = hiddenMenus.includes(menuKey)
      ? hiddenMenus.filter((key) => key !== menuKey)
      : [...hiddenMenus, menuKey];
    dispatch(onSetHiddenActivityBarMenus(newHiddenMenus));
    await saveHiddenMenus(newHiddenMenus);
  };

  // 选中菜单
  const handleSelectMenu = (menuKey: string) => {
    dispatch(onActiveMenu(menuKey));
  };

  const handleItemContextMenu = (
    e: React.MouseEvent,
    title?: string,
    menuKey?: string,
  ) => {
    setContextMenuTarget({ title, menuKey });
  };

  const handleContainerContextMenu = (e: React.MouseEvent) => {
    // If we click on the container directly, clear the specific item target
    if (e.target === e.currentTarget) {
      setContextMenuTarget({});
    }
  };

  // 获取所有菜单项
  const allMenuItems = React.useMemo(() => {
    const items: Array<{
      id: string;
      type: "main" | "app" | "bespoke";
      title: string;
      data: any;
    }> = [];

    // 主菜单项
    mainMenuItems.forEach((item) => {
      items.push({
        id: item.key,
        type: "main",
        title: i18n.text(item.labelKey),
        data: item,
      });
    });

    // 动态应用项
    activeApps.forEach((app) => {
      items.push({
        id: `app:${app.id}`,
        type: "app",
        title: app.name || app.id,
        data: app,
      });
    });

    // 自定义插件项
    getActivityBarItemsWithPluginId().forEach(({ item, pluginId }) => {
      const plugin = bespokePlugins.find((p) => p.id === pluginId);
      items.push({
        id: `bespoke:${item.id}`,
        type: "bespoke",
        title: item.title || plugin?.name || item.id,
        data: { ...item, pluginId, plugin },
      });
    });

    return items;
  }, [i18n, activeApps, bespokePlugins]);

  // 根据保存的排序对菜单项进行排序
  const sortedMenuItems = React.useMemo(() => {
    if (menuOrder.length === 0) return allMenuItems;

    // 创建一个映射，方便查找
    const itemMap = new Map(allMenuItems.map((item) => [item.id, item]));

    // 按照保存的顺序重新排序
    const sorted = menuOrder
      .map((id: string) => itemMap.get(id))
      .filter(Boolean) as typeof allMenuItems;

    // 添加任何新的菜单项（可能是新安装的插件）
    const existingIds = new Set(sorted.map((item) => item.id));
    allMenuItems.forEach((item) => {
      if (!existingIds.has(item.id)) {
        sorted.push(item);
      }
    });

    return sorted;
  }, [allMenuItems, menuOrder]);

  // 获取用于拖拽的 id 列表
  const itemIds = React.useMemo(() => {
    return sortedMenuItems
      .filter((item) => !hiddenMenus.includes(item.id))
      .map((item) => item.id);
  }, [sortedMenuItems, hiddenMenus]);

  // 配置传感器
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 5, // 只有拖动超过 5px 才触发
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    }),
  );

  // 处理拖拽结束
  const handleDragEnd = async (event: any) => {
    const { active, over } = event;

    if (over && active.id !== over.id) {
      const oldIndex = itemIds.indexOf(active.id);
      const newIndex = itemIds.indexOf(over.id);
      const newSortedIds = arrayMove(itemIds, oldIndex, newIndex);

      // 更新所有菜单项的完整排序（包括隐藏的）
      const allIds = sortedMenuItems.map((item) => item.id);
      const oldIdx = allIds.indexOf(active.id);
      const newIdx = allIds.indexOf(over.id);
      const newFullOrder = arrayMove(allIds, oldIdx, newIdx);

      dispatch(onSetActivityBarMenuOrder(newFullOrder));
      await saveMenuOrder(newFullOrder);
    }

    setActiveId(null);
  };

  const handleDragStart = (event: any) => {
    setActiveId(event.active.id);
  };

  // 渲染菜单项
  const renderMenuItem = (item: (typeof allMenuItems)[0]) => {
    if (item.type === "main") {
      return (
        <MenuItem
          inLeft={inLeft}
          menuKey={item.id}
          onSelect={handleSelectMenu}
          iconType={item.data.iconType}
          title={item.title}
          hiddenMenus={hiddenMenus}
          onToggleMenu={handleToggleMenu}
          onContextMenu={handleItemContextMenu}
        />
      );
    } else if (item.type === "app") {
      return (
        <MenuItem
          inLeft={inLeft}
          menuKey={item.id}
          onSelect={handleSelectMenu}
          iconUrl={item.data.icon}
          title={item.title}
          onContextMenu={handleItemContextMenu}
        />
      );
    } else if (item.type === "bespoke") {
      const { pluginId, plugin, ...restItem } = item.data;
      return (
        <PluginItem
          id={restItem.id}
          title={restItem.pluginName || restItem.title}
          icon={plugin?.icon || restItem.icon}
          primarySidebarViewId={restItem.primarySidebarViewId}
          onClick={restItem.onClick}
          onSelectMenu={handleSelectMenu}
          inLeft={inLeft}
          onContextMenu={handleItemContextMenu}
        />
      );
    }
    return null;
  };

  const allMenus = React.useMemo(() => {
    const list: { key: string; label: string }[] = [];
    allMenuItems.forEach((item) => {
      list.push({
        key: item.id,
        label: item.title,
      });
    });
    return list;
  }, [allMenuItems]);

  // 找到正在拖拽的项目
  const activeItem = sortedMenuItems.find((item) => item.id === activeId);

  return (
    <ActivityBarContextMenu
      title={contextMenuTarget.title}
      menuKey={contextMenuTarget.menuKey}
      hiddenMenus={hiddenMenus}
      onToggleMenu={handleToggleMenu}
      allMenus={allMenus}
      className={styles.wrapper}
    >
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={itemIds} strategy={verticalListSortingStrategy}>
          <div
            className={styles.container}
            onContextMenu={handleContainerContextMenu}
          >
            {sortedMenuItems
              .filter((item) => !hiddenMenus.includes(item.id))
              .map((item) => (
                <SortableMenuItem key={item.id} id={item.id}>
                  {renderMenuItem(item)}
                </SortableMenuItem>
              ))}
          </div>
        </SortableContext>
        <DragOverlay>
          {activeId && activeItem ? (
            <div style={{ opacity: 0.8 }}>{renderMenuItem(activeItem)}</div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </ActivityBarContextMenu>
  );
};

export default MenusBar;
