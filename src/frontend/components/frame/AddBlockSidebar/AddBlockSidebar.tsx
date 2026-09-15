import React from "react";
import styles from "./AddBlockSidebar.less";
import classNames from "classnames";
import { useAppSelector } from "reducers/store";
import { ResizableSidebar } from "components";
import {
  AddBlockHeader,
  Files,
  FuncList,
  SearchResults,
  BlockMenus,
} from "./components";
import { Switch, Case } from "react-if";
import { useSize } from "ahooks";

interface AddBlockSiderbarProps {}

const AddBlockSidebar = (props: AddBlockSiderbarProps) => {
  const showAddBlock = useAppSelector(
    (state) => state.blockEdit.showAddBlock,
  );
  const searchValue = useAppSelector(
    (state) => state.blockEdit.addBlockSearchValue,
  );
  const addType = useAppSelector((state) => state.blockEdit.addType);
  const size = useSize(document.getElementById("addBlockSidebar"));
  const height = (size?.height || 500) - 40;
  return (
    <ResizableSidebar id={"addBlockSidebar"} show={showAddBlock}>
      <div className={classNames(styles.container)}>
        <AddBlockHeader />
        <div className={classNames(styles.content)} style={{ height }}>
          <Switch>
            <Case condition={addType === "func"}>
              <FuncList searchValue={searchValue} />
            </Case>
            <Case condition={addType === "file"}>
              <Files />
            </Case>
            <Case condition={addType === "block" && !!searchValue}>
              <SearchResults searchValue={searchValue} />
            </Case>
            <Case condition={addType === "block" && !searchValue}>
              <BlockMenus />
            </Case>
          </Switch>
        </div>
      </div>
    </ResizableSidebar>
  );
};

export default AddBlockSidebar;
