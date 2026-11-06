import React from "react";
import styles from "./CommandPalette.less";
import { Input, type InputRef } from "antd";
import {
  AppstoreOutlined,
  BlockOutlined,
  BookOutlined,
  ClearOutlined,
  CodeOutlined,
  CommentOutlined,
  DatabaseOutlined,
  EllipsisOutlined,
  ExpandOutlined,
  FileSearchOutlined,
  FileTextOutlined,
  SearchOutlined,
  FolderOpenOutlined,
  FolderOutlined,
  InfoCircleOutlined,
  LayoutOutlined,
  MacCommandOutlined,
  MenuFoldOutlined,
  MessageOutlined,
  NumberOutlined,
  PictureOutlined,
  PlayCircleOutlined,
  ReadOutlined,
  RobotOutlined,
  ShrinkOutlined,
  SyncOutlined,
  TableOutlined,
  ToolOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { maxWin, restoreWin, onLayoutShow } from "reducers/frame/frameSlice";
import { onDoAction } from "reducers/frame/actionSlice";
import { describeUpdateMenu } from "reducers/frame/updateSlice";
import { matchAnyPinyin } from "@/utils/pinyinMatch";

interface CommandPaletteProps {
  visible: boolean;
  onClose: () => void;
}

interface CommandItem {
  id: string;
  icon: React.ReactNode;
  title: string;
  category: string;
  shortcut?: string;
  run: () => void;
}

/** 命令标题中命中片段高亮 */
const renderHighlight = (text: string, query: string) => {
  const q = query.trim();
  if (!q) return text;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx < 0) return text;
  return (
    <>
      {text.slice(0, idx)}
      <mark className={styles.mark}>{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
};

const CommandPalette: React.FC<CommandPaletteProps> = (props) => {
  const { visible, onClose } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const inputRef = React.useRef<InputRef>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const [query, setQuery] = React.useState("");
  const [activeIndex, setActiveIndex] = React.useState(0);

  const layoutShowPrimarySidebar = useAppSelector(
    (state) => state.frame.layoutShowPrimarySidebar,
  );
  const layoutShowSecondarySidebar = useAppSelector(
    (state) => state.frame.layoutShowSecondarySidebar,
  );
  const layoutShowPanelSidebar = useAppSelector(
    (state) => state.frame.layoutShowPanelSidebar,
  );
  const layoutShowActivityBar = useAppSelector(
    (state) => state.frame.layoutShowActivityBar,
  );
  const layoutShowStatusBar = useAppSelector(
    (state) => state.frame.layoutShowStatusBar,
  );
  const appUpdate = useAppSelector((state) => state.appUpdate);

  const commands = React.useMemo<CommandItem[]>(() => {
    const categoryGeneral = i18n.text("common.commandPalette.category.general");
    const categoryView = i18n.text("common.commandPalette.category.view");
    const categoryPage = i18n.text("common.commandPalette.category.page");
    const categoryTerminal = i18n.text(
      "common.commandPalette.category.terminal",
    );
    const categoryWindow = i18n.text("common.commandPalette.category.window");
    const menuAction = (actionId: string) => () =>
      dispatch(onDoAction({ actionId }));
    const toggleLayout = (key: string, value: boolean) => () =>
      dispatch(onLayoutShow({ key, value }));
    return [
      // 通用
      {
        id: "newFile",
        icon: <FileTextOutlined />,
        title: i18n.text("common.header.menu.file.newFile"),
        category: categoryGeneral,
        shortcut: "Ctrl+N",
        run: menuAction("menu_const_newFile"),
      },
      {
        id: "newBook",
        icon: <BookOutlined />,
        title: i18n.text("common.header.menu.file.newBook"),
        category: categoryGeneral,
        run: menuAction("menu_const_newBook"),
      },
      {
        id: "openWorkspace",
        icon: <FolderOpenOutlined />,
        title: i18n.text("common.header.menu.file.openWorkspace"),
        category: categoryGeneral,
        run: menuAction("menu_const_openWorkspace"),
      },
      {
        id: "newWindow",
        icon: <ExpandOutlined />,
        title: i18n.text("common.header.menu.newWindow"),
        category: categoryGeneral,
        shortcut: "Ctrl+Shift+N",
        run: menuAction("menu_const_newWindow"),
      },
      {
        id: "newChat",
        icon: <MessageOutlined />,
        title: i18n.text("common.header.menu.chat.new"),
        category: categoryGeneral,
        run: menuAction("menu_const_newChat"),
      },
      {
        id: "find",
        icon: <SearchOutlined />,
        title: i18n.text("common.header.menu.find"),
        category: categoryGeneral,
        shortcut: "Ctrl+F",
        run: menuAction("menu_const_find"),
      },
      {
        id: "manageBooks",
        icon: <BookOutlined />,
        title: i18n.text("common.header.menu.books"),
        category: categoryGeneral,
        run: menuAction("menu_const_manageBooks"),
      },
      {
        id: "showUnits",
        icon: <TableOutlined />,
        title: i18n.text("common.header.menu.view.unit"),
        category: categoryGeneral,
        run: menuAction("menu_const_showUnits"),
      },
      {
        id: "openDocs",
        icon: <ReadOutlined />,
        title: i18n.text("common.header.menu.docs"),
        category: categoryGeneral,
        run: menuAction("menu_const_openDocs"),
      },
      {
        id: "checkUpdate",
        icon: <SyncOutlined />,
        title: i18n.text(describeUpdateMenu(appUpdate).labelKey),
        category: categoryGeneral,
        run: menuAction("menu_const_checkUpdate"),
      },
      {
        id: "showAbout",
        icon: <InfoCircleOutlined />,
        title: i18n.text("common.header.menu.about"),
        category: categoryGeneral,
        run: menuAction("menu_const_showAbout"),
      },
      // 视图：布局开关按当前状态动态展示"显示/隐藏"
      {
        id: "togglePrimarySidebar",
        icon: <LayoutOutlined />,
        title: i18n.text(
          layoutShowPrimarySidebar
            ? "common.commandPalette.view.primarySidebar.hide"
            : "common.commandPalette.view.primarySidebar.show",
        ),
        category: categoryView,
        run: toggleLayout("primarySidebar", !layoutShowPrimarySidebar),
      },
      {
        id: "toggleSecondarySidebar",
        icon: <CommentOutlined />,
        title: i18n.text(
          layoutShowSecondarySidebar
            ? "common.commandPalette.view.secondarySidebar.hide"
            : "common.commandPalette.view.secondarySidebar.show",
        ),
        category: categoryView,
        run: toggleLayout("secondarySidebar", !layoutShowSecondarySidebar),
      },
      {
        id: "togglePanel",
        icon: <AppstoreOutlined />,
        title: i18n.text(
          layoutShowPanelSidebar
            ? "common.commandPalette.view.panel.hide"
            : "common.commandPalette.view.panel.show",
        ),
        category: categoryView,
        run: toggleLayout("panel", !layoutShowPanelSidebar),
      },
      {
        id: "toggleActivityBar",
        icon: <MenuFoldOutlined />,
        title: i18n.text(
          layoutShowActivityBar
            ? "common.commandPalette.view.activityBar.hide"
            : "common.commandPalette.view.activityBar.show",
        ),
        category: categoryView,
        run: toggleLayout("activityBar", !layoutShowActivityBar),
      },
      {
        id: "toggleStatusBar",
        icon: <EllipsisOutlined />,
        title: i18n.text(
          layoutShowStatusBar
            ? "common.commandPalette.view.statusBar.hide"
            : "common.commandPalette.view.statusBar.show",
        ),
        category: categoryView,
        run: toggleLayout("statusBar", !layoutShowStatusBar),
      },
      // 页面
      {
        id: "activateFiles",
        icon: <FolderOutlined />,
        title: i18n.text("common.header.menu.files.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateFiles"),
      },
      {
        id: "activateSearch",
        icon: <FileSearchOutlined />,
        title: i18n.text("common.header.menu.search.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateSearch"),
      },
      {
        id: "activateExtension",
        icon: <BlockOutlined />,
        title: i18n.text("common.header.menu.extension.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateExtension"),
      },
      {
        id: "activateTools",
        icon: <ToolOutlined />,
        title: i18n.text("common.header.menu.tools.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateTools"),
      },
      {
        id: "activateAsset",
        icon: <DatabaseOutlined />,
        title: i18n.text("common.header.menu.asset.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateAsset"),
      },
      {
        id: "activateRun",
        icon: <PlayCircleOutlined />,
        title: i18n.text("common.header.menu.run.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateRun"),
      },
      {
        id: "activateAI",
        icon: <RobotOutlined />,
        title: i18n.text("common.header.menu.ai.activate"),
        category: categoryPage,
        run: menuAction("menu_const_activateAI"),
      },
      {
        id: "activateVariables",
        icon: <NumberOutlined />,
        title: i18n.text("common.header.menu.settings.variables"),
        category: categoryPage,
        run: menuAction("menu_const_activateSettingsVariables"),
      },
      {
        id: "activateIcons",
        icon: <PictureOutlined />,
        title: i18n.text("common.header.menu.settings.icons"),
        category: categoryPage,
        run: menuAction("menu_const_activateSettingsIcons"),
      },
      {
        id: "activateOutput",
        icon: <FileTextOutlined />,
        title: i18n.text("common.header.menu.output"),
        category: categoryPage,
        run: menuAction("menu_const_activateOutput"),
      },
      // 终端
      {
        id: "newTerminal",
        icon: <CodeOutlined />,
        title: i18n.text("common.header.menu.terminal.new"),
        category: categoryTerminal,
        shortcut: "Ctrl+`",
        run: menuAction("menu_const_newTerminal"),
      },
      {
        id: "closeAllTerminals",
        icon: <ClearOutlined />,
        title: i18n.text("common.header.menu.terminal.closeAll"),
        category: categoryTerminal,
        run: menuAction("menu_const_closeAllTerminals"),
      },
      // 窗口
      {
        id: "maximizeWindow",
        icon: <ExpandOutlined />,
        title: i18n.text("common.commandPalette.window.maximize"),
        category: categoryWindow,
        run: () => dispatch(maxWin()),
      },
      {
        id: "restoreWindow",
        icon: <ShrinkOutlined />,
        title: i18n.text("common.commandPalette.window.restore"),
        category: categoryWindow,
        run: () => dispatch(restoreWin()),
      },
    ];
  }, [
    i18n,
    dispatch,
    layoutShowPrimarySidebar,
    layoutShowSecondarySidebar,
    layoutShowPanelSidebar,
    layoutShowActivityBar,
    layoutShowStatusBar,
    appUpdate,
  ]);

  const filteredCommands = React.useMemo(() => {
    const q = query.trim();
    if (!q) return commands;
    return commands.filter((cmd) =>
      matchAnyPinyin([cmd.title, cmd.category], q),
    );
  }, [commands, query]);

  React.useEffect(() => {
    if (!visible) return;
    setQuery("");
    setActiveIndex(0);
    setTimeout(() => {
      inputRef.current?.focus();
    }, 0);
  }, [visible]);

  React.useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // 键盘切换选中项时保持可见
  React.useEffect(() => {
    if (!visible) return;
    const el = listRef.current?.querySelector<HTMLElement>(
      `[data-index="${activeIndex}"]`,
    );
    el?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, visible]);

  const executeCommand = React.useCallback(
    (cmd: CommandItem) => {
      cmd.run();
      onClose();
    },
    [onClose],
  );

  const handleKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLInputElement>) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (filteredCommands.length === 0) return;
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setActiveIndex((prev) => (prev + 1) % filteredCommands.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setActiveIndex(
          (prev) =>
            (prev - 1 + filteredCommands.length) % filteredCommands.length,
        );
        return;
      }
      if (event.key === "Enter") {
        event.preventDefault();
        const current = filteredCommands[activeIndex];
        if (current) {
          executeCommand(current);
        }
      }
    },
    [activeIndex, executeCommand, filteredCommands, onClose],
  );

  if (!visible) {
    return null;
  }

  return (
    <div className={styles.container}>
      <div className={styles.panel}>
        <div className={styles.inputRow}>
          <MacCommandOutlined className={styles.inputIcon} />
          <Input
            ref={inputRef}
            value={query}
            variant="borderless"
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className={styles.input}
            placeholder={i18n.text("common.commandPalette.placeholder")}
          />
        </div>
        <div className={styles.listBody} ref={listRef}>
          {filteredCommands.length === 0 ? (
            <div className={styles.empty}>
              {i18n.text("common.commandPalette.empty")}
            </div>
          ) : (
            filteredCommands.map((cmd, index) => (
              <div
                key={cmd.id}
                data-index={index}
                className={
                  index === activeIndex ? styles.itemActive : styles.item
                }
                onClick={() => executeCommand(cmd)}
                onMouseEnter={() => setActiveIndex(index)}
              >
                <span className={styles.itemIcon}>{cmd.icon}</span>
                <span className={styles.itemTitle}>
                  {renderHighlight(cmd.title, query)}
                </span>
                {cmd.shortcut ? (
                  <span className={styles.shortcut}>{cmd.shortcut}</span>
                ) : null}
                <span className={styles.itemCategory}>{cmd.category}</span>
              </div>
            ))
          )}
        </div>
        <div className={styles.footer}>
          <span>{i18n.text("common.globalSearch.footer.navigate")}</span>
          <span>{i18n.text("common.globalSearch.footer.open")}</span>
          <span>{i18n.text("common.globalSearch.footer.close")}</span>
        </div>
      </div>
    </div>
  );
};

export default CommandPalette;
