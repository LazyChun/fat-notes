/*
 * @Author: lazychun
 * @Date: 2026-09-15 01:38:48
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 01:38:48
 */
import { useDebounceEffect, useSafeState, useSize } from "ahooks";
import { useRef, useMemo } from "react";
import { block } from "utils";

interface UseFixLayoutProps {
  itemsCount: number;
}

// 多图表自适应布局
const useFixLayout = (props: UseFixLayoutProps) => {
  const { itemsCount } = props;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentSize = useSize(containerRef);
  const [cSize, setCSize] = useSafeState({
    width: contentSize?.width || 0,
    height: contentSize?.height || 0,
  });
  useDebounceEffect(
    () => {
      if (contentSize) {
        setCSize({ width: contentSize?.width, height: contentSize?.height });
      }
    },
    [contentSize],
    { wait: 100 },
  );

  const { width, height, col, row } = useMemo(() => {
    return block.getChildFixLayout(itemsCount, cSize);
  }, [itemsCount, cSize]);

  const sizeInited = useMemo(() => {
    return cSize.width > 0 && cSize.height > 0;
  }, [cSize]);

  return {
    containerRef,
    col,
    row,
    itemWidth: width,
    itemHeight: height,
    sizeInited,
  };
};

export default useFixLayout;
