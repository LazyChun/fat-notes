import React from "react";
import styles from "./Search.less";
import { SearchPanel, SearchButton } from "./componets";

interface SearchProps {}

// 查询组件
const Search: React.FC<SearchProps> = () => {
  const [visible, setVisible] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const closePanel = React.useCallback(() => {
    setVisible(false);
  }, []);

  const openPanel = React.useCallback(() => {
    setVisible(true);
  }, []);

  React.useEffect(() => {
    const onMouseDown = (event: MouseEvent) => {
      if (!visible) return;
      const target = event.target as Node | null;
      if (!target) return;
      if (containerRef.current?.contains(target)) return;
      setVisible(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setVisible(true);
        return;
      }
      if (event.key === "Escape") {
        setVisible(false);
      }
    };
    window.addEventListener("mousedown", onMouseDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onMouseDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [visible]);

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
      <SearchPanel visible={visible} onClose={closePanel} />
    </div>
  );
};

export default Search;
