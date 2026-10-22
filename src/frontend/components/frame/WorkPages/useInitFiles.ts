import { useEffect } from "react";
import { isEmpty } from "lodash";
import { onLoadActiveBoards } from "reducers/board/boardSlice";
import { onCloseBoards } from "reducers/frame/workSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";

const useInitFiles = () => {
  const dispatch = useAppDispatch();
  const pageInfos = useAppSelector((state) => state.book.pageInfos);
  const splitPanels = useAppSelector((state) => state.workFrame.splitPanels);
  const catalogsLoadVersion = useAppSelector(
    (state) => state.book.catalogsLoadVersion,
  );

  useEffect(() => {
    dispatch(onLoadActiveBoards());
  }, []);

  // 布局里恢复的页签可能指向已删除的文件（如删除时未同步关闭页签），
  // 文件目录加载完成后清理这些残留页签，避免只显示一个空白的选中页。
  // 只在目录加载完成（catalogsLoadVersion 变化，含挂载）时执行：
  // 新建文件流程中页签先于目录列表更新，若跟随 splitPanels 变化触发，
  // 新页签会被误判为残留页签而关闭，导致新文件无法自动选中高亮
  useEffect(() => {
    if (!catalogsLoadVersion || isEmpty(pageInfos) || isEmpty(splitPanels)) {
      return;
    }
    const existIds = new Set(pageInfos.map((item) => item.id));
    const boardIds = new Set<string>();
    splitPanels.forEach((panel) => {
      panel.tabs.forEach((tab) => {
        // 插件页面不属于文件目录，不能当成已删除文件处理
        if (tab.boardId && !tab.boardId.startsWith("plugin:")) {
          boardIds.add(tab.boardId);
        }
      });
    });
    const staleIds = Array.from(boardIds).filter((id) => !existIds.has(id));
    if (staleIds.length) {
      dispatch(onCloseBoards(staleIds));
    }
    // 故意不依赖 pageInfos/splitPanels：清理只需跟随目录加载时机
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [catalogsLoadVersion, dispatch]);
};

export default useInitFiles;
