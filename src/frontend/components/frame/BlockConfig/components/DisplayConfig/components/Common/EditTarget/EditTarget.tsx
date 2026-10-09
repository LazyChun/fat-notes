import React, { createContext, ReactNode, useCallback, useContext } from "react";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

type EditTargetBlock = Partial<Block.Item> | undefined;

export interface EditTargetValue {
  block: EditTargetBlock;
  onUpdate: (path: string, value: unknown) => void;
}

const EditTargetContext = createContext<EditTargetValue | null>(null);

interface EditTargetProps extends EditTargetValue {
  children: ReactNode;
}

// 让展示配置项编辑传入的配置，而不是当前编辑的卡片（如设置页的默认样式）
const EditTarget = (props: EditTargetProps) => {
  const { block, onUpdate, children } = props;
  return (
    <EditTargetContext.Provider value={{ block, onUpdate }}>
      {children}
    </EditTargetContext.Provider>
  );
};

// 读取正在编辑的配置
export const useEditTargetValue = <T,>(
  selector: (block: EditTargetBlock) => T,
): T => {
  const target = useContext(EditTargetContext);
  const storeValue = useAppSelector((state) =>
    target ? undefined : selector(state.blockEdit.currentBlock),
  );
  return target ? selector(target.block) : (storeValue as T);
};

// 更新正在编辑的配置
export const useEditTargetUpdate = () => {
  const target = useContext(EditTargetContext);
  const dispatch = useAppDispatch();
  return useCallback(
    (path: string, value: unknown) => {
      if (target) {
        target.onUpdate(path, value);
        return;
      }
      dispatch(onUpdateEditBlock({ path, value }));
    },
    [dispatch, target],
  );
};

// 配置项搜索词；编辑传入的配置时不参与卡片配置的搜索
export const useEditTargetSearchValue = () => {
  const target = useContext(EditTargetContext);
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue,
  );
  return target ? "" : searchValue;
};

export default EditTarget;
