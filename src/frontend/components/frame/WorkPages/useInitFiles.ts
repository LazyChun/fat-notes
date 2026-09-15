import { useEffect } from "react";
import { onLoadActiveBoards } from "reducers/board/boardSlice";
import { useAppSelector, useAppDispatch } from "reducers/store";

const useInitFiles = () => {
  const dispatch = useAppDispatch();
  const boards = useAppSelector((state) => state.board.boards);
  const workFrame = useAppSelector((state) => state.workFrame);

  useEffect(() => {
    console.log("workFrame========>>>AGGAd", workFrame, boards);
    dispatch(onLoadActiveBoards());
  }, []);
};

export default useInitFiles;
