import React, { useEffect } from "react";
import styles from "./AnchorPositionModal.less";
import { Popconfirm } from "antd";
import { useI18n } from "hooks";
import classNames from "classnames";
import { useSafeState } from "ahooks";
import { useAppSelector, useAppDispatch } from "reducers/store";
import { onEditLinkLines } from "reducers/block/blockActionSlice";
import { Tip } from "components";

interface AnchorPositionModalProps {
  children: React.ReactNode;
  title: string;
  selectedBgColor: string;
  linkLine: Block.LinkLine;
  fromAnchor?: boolean;
}

const AnchorPositionModal = (props: AnchorPositionModalProps) => {
  const { children, title, selectedBgColor, linkLine, fromAnchor } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );

  const handleConfirm = () => {
    const linkLines = currentBlock.linkLines || [];
    dispatch(
      onEditLinkLines({
        linkLines: linkLines.map((item) => {
          if (item.id === linkLine.id) {
            if (fromAnchor) {
              return { ...item, fromAnchor: pos };
            }
            return { ...item, toAnchor: pos };
          }
          return item;
        }),
      })
    );
  };

  const [pos, setPos] = useSafeState("");

  // 更新弹框选中值
  const [refresh, setRefresh] = useSafeState(0);
  useEffect(() => {
    if (fromAnchor) {
      setPos(linkLine.fromAnchor);
    } else {
      setPos(linkLine.toAnchor);
    }
  }, [linkLine, refresh]);

  const handleSelect = (position: string) => {
    setPos(position);
  };

  return (
    <Popconfirm
      title={title}
      icon={null}
      destroyTooltipOnHide={true}
      onCancel={() => setRefresh(Math.random())}
      rootClassName={styles.container}
      description={
        <div className={styles.content}>
          <div className={styles.box}>
            <div className={styles.text}>
              {i18n.text("block.add.selector.card")}
            </div>

            <div
              style={{
                background: pos === "left" ? selectedBgColor : undefined,
              }}
              onClick={() => handleSelect("left")}
              className={classNames(styles.dot, styles.leftDot)}
            >
              <Tip placement={"left"} text={i18n.text("common.position.left")}>
                <div className={styles.dotFill}></div>
              </Tip>
            </div>

            <div
              style={{
                background: pos === "right" ? selectedBgColor : undefined,
              }}
              onClick={() => handleSelect("right")}
              className={classNames(styles.dot, styles.rightDot)}
            >
              <Tip
                placement={"right"}
                text={i18n.text("common.position.right")}
              >
                <div className={styles.dotFill}></div>
              </Tip>
            </div>
            <div
              style={{
                background: pos === "top" ? selectedBgColor : undefined,
              }}
              onClick={() => handleSelect("top")}
              className={classNames(styles.dot, styles.topDot)}
            >
              <Tip placement={"top"} text={i18n.text("common.position.top")}>
                <div className={styles.dotFill}></div>
              </Tip>
            </div>
            <div
              style={{
                background: pos === "bottom" ? selectedBgColor : undefined,
              }}
              onClick={() => handleSelect("bottom")}
              className={classNames(styles.dot, styles.bottomDot)}
            >
              <Tip
                placement={"bottom"}
                text={i18n.text("common.position.bottom")}
              >
                <div className={styles.dotFill}></div>
              </Tip>
            </div>
          </div>
        </div>
      }
      onConfirm={() => handleConfirm()}
    >
      {children}
    </Popconfirm>
  );
};

export default AnchorPositionModal;
