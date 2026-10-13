import React from "react";
import styles from "./Search.less";
import { CommandPalette, SearchPanel, SearchButton } from "./componets";

interface SearchProps {}

// 查询组件
const Search: React.FC<SearchProps> = () => {
  const [visible, setVisible] = React.useState(false);
  const [commandVisible, setCommandVisible] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const closePanel = React.useCallback(() => {
    setVisible(false);
  }, []);

  const openPanel = React.useCallback(() => {
    setCommandVisible(false);
    setVisible(true);
  }, []);

  const closeCommandPalette = React.useCallback(() => {
    setCommandVisible(false);
  }, []);

  // 搜索面板内点击"命令面板"卡片：关闭搜索、打开命令面板
  const openCommandPalette = React.useCallback(() => {
    setVisible(false);
    setCommandVisible(true);
  }, []);

  React.useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (!visible && !commandVisible) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      setVisible(false);
      setCommandVisible(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setCommandVisible(false);
        setVisible(true);
        return;
      }
      if (event.key === "Escape") {
        setVisible(false);
        setCommandVisible(false);
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible, commandVisible]);

  return (
    <div
      ref={containerRef}
      className={styles.container}
      onDoubleClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
      }}
    >
      <SearchButton visible={visible} onClick={openPanel} />
      <SearchPanel
        visible={visible}
        onClose={closePanel}
        onOpenCommandPalette={openCommandPalette}
      />
      <CommandPalette visible={commandVisible} onClose={closeCommandPalette} />
    </div>
  );
};

export default Search;
