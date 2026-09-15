import React, {
  ReactNode,
  CSSProperties,
  useMemo,
  useEffect,
  createContext,
  useContext,
} from "react";
import classNames from "classnames";
import styles from "./SearchBox.less";
import { useSafeState } from "ahooks";

const SEARCH_BOX_UNIQ_CLASS = "$_searchBox_$";

interface SearchBoxContextType {
  visible: boolean;
  // 高亮的子元素id
  highLightChildrenCount: number;
}

const SearchBoxContext = createContext<SearchBoxContextType>({
  visible: false,
  highLightChildrenCount: -1,
});

interface SearchBoxProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  id?: string;
  searchValue?: string;
  searchClass: string;
}

// 组件查找范围
const SearchBox = (props: SearchBoxProps) => {
  const { id, searchValue, children, className, style, searchClass } = props;
  const [visible, setVisible] = useSafeState(true);
  const { visible: parentV, highLightChildrenCount: pHighLightChildrenCount } =
    useContext(SearchBoxContext);
  const [highLightChildrenCount, setHighLightChildrenCount] =
    useSafeState<number>(0);
  const boxId = useMemo(() => {
    return id || "searchBox_" + Math.random().toString();
  }, [id]);

  useEffect(() => {
    if (parentV && pHighLightChildrenCount === 0 && !visible) {
      setVisible(true);
    }
  }, [parentV]);

  const getHighLightChildrenCount = () => {
    const boxEle = document.getElementById(boxId);
    const children = boxEle.getElementsByClassName(SEARCH_BOX_UNIQ_CLASS);
    let count = 0;
    for (let i = 0; i < children.length; i++) {
      const childBox = children.item(i);
      const searchResult = childBox.getElementsByClassName(searchClass);
      count = count + searchResult.length;
    }
    return count;
  };

  useEffect(() => {
    if (searchValue) {
      const boxEle = document.getElementById(boxId);
      const searchResult = boxEle.getElementsByClassName(searchClass);
      setHighLightChildrenCount(getHighLightChildrenCount());
      if (searchResult.length) {
        if (!visible) {
          setVisible(true);
        }
      } else {
        if (
          visible &&
          (pHighLightChildrenCount > 0 || pHighLightChildrenCount === -1)
        ) {
          setVisible(false);
        }
      }
    } else {
      setVisible(true);
    }
  }, [searchValue, parentV, visible, pHighLightChildrenCount]);

  return (
    <SearchBoxContext.Provider value={{ visible, highLightChildrenCount }}>
      <div
        id={boxId}
        style={style}
        className={classNames(
          styles.container,
          SEARCH_BOX_UNIQ_CLASS,
          className,
          {
            [styles.show]: visible,
          }
        )}
      >
        {children}
      </div>
    </SearchBoxContext.Provider>
  );
};

export default SearchBox;
