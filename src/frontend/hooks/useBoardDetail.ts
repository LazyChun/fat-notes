/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:41:37
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:41:37
 */
import { useEffect } from "react";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onFetchBoard } from "reducers/board/boardSlice";

interface UseBoardDetailProps {
  boardId: string;
}

// 获取board详情
const useBoardDetail = (props: UseBoardDetailProps) => {
  const { boardId } = props;
  const { boards, initLoading, loadingId } = useAppSelector(
    (state) => state.board,
  );
  const dispatch = useAppDispatch();
  const board = boards.find((b) => b.id === boardId);
  useEffect(() => {
    if (loadingId !== boardId && !board && boardId) {
      dispatch(onFetchBoard({ id: boardId }));
    }
  }, [initLoading, loadingId, !!board, boardId]);
  if (board) {
    return { board, loading: false };
  }
  return { board, loading: true };
};

export default useBoardDetail;
