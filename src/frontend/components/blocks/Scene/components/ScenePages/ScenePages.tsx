import React from "react";
import styles from "./ScenePages.less";
import classNames from "classnames";
import { PageItem, AddPage } from "./components";
import { useI18n } from "hooks";

interface ScenePagesProps {
  boxs: BlockOptions.SceneBox[];
  activeBoxId?: string;
  // 是否可编辑 预览态仅支持切换页面
  editable?: boolean;
  onSwitchPage: (boxId: string) => void;
  onAddPage: () => void;
  onRemovePage: (boxId: string) => void;
  onRenamePage: (boxId: string, name: string) => void;
}

// 场景页面管理栏 编辑态支持切换/重命名/删除/新增页面，预览态仅支持切换
const ScenePages = (props: ScenePagesProps) => {
  const {
    boxs,
    activeBoxId,
    editable = true,
    onSwitchPage,
    onAddPage,
    onRemovePage,
    onRenamePage,
  } = props;
  const i18n = useI18n();
  return (
    <div className={classNames(styles.container)}>
      <div className={styles.pages}>
        {boxs.map((box, index) => {
          return (
            <PageItem
              key={box.id}
              box={box}
              active={box.id === activeBoxId}
              editable={editable}
              canRemove={boxs.length > 1}
              defaultName={i18n.text("block.scene.pageName") + (index + 1)}
              onSwitchPage={onSwitchPage}
              onRemovePage={onRemovePage}
              onRenamePage={onRenamePage}
            />
          );
        })}
      </div>
      {editable && <AddPage onAdd={onAddPage} />}
    </div>
  );
};

export default ScenePages;
