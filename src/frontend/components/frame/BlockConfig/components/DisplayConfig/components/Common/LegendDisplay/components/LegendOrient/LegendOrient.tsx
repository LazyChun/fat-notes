import React from "react";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import classNames from "classnames";
import styles from "./LegendOrient.less";
import { FatForm } from "components";
import { Radio } from "antd";

// 图例布局朝向
const LegendOrient = () => {
  const i18n = useI18n();
  // 图例布局
  const orient = useAppSelector(
    (state) => state.blockEdit.currentBlock?.commonOptions?.legend?.orient
  );
  const dispatch = useAppDispatch();
  // 更新布局方向
  const handleChangeOrient = (v: string) => {
    dispatch(
      onUpdateEditBlock({
        path: "commonOptions.legend.orient",
        value: v,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.config.legend.orient.title")}
          </DisplayHighLight>
        }
      >
        <Radio.Group
          onChange={(e) => handleChangeOrient(e.target.value)}
          value={orient}
          className={styles.orientWrap}
        >
          <Radio.Button value={"horizontal"}>
            <DisplayHighLight>
              {i18n.text("block.config.legend.orient.horizontal")}
            </DisplayHighLight>
          </Radio.Button>
          <Radio.Button value={"vertical"}>
            <DisplayHighLight>
              {i18n.text("block.config.legend.orient.vertical")}
            </DisplayHighLight>
          </Radio.Button>
        </Radio.Group>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default LegendOrient;
