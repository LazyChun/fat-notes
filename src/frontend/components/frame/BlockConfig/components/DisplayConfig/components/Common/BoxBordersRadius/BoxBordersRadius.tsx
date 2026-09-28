import React from "react";
import classNames from "classnames";
import styles from "./BoxBordersRaduis.less";
import { useI18n } from "hooks";
import { DisplayBox, DisplayHighLight } from "../../Common";
import { Form, Space, InputNumber } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { get } from "lodash";

interface BoxBordersRaduisProps {
  radiusPath: string;
  title?: string;
  // 卡片外框挂在 commonOptions，其余样式仍在 options
  configRoot?: "options" | "commonOptions";
}

const BoxBordersRadius = (props: BoxBordersRaduisProps) => {
  const { radiusPath, title, configRoot = "options" } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();

  const rootValue = useAppSelector((state) =>
    configRoot === "commonOptions"
      ? state.blockEdit.currentBlock?.commonOptions
      : state.blockEdit.currentBlock?.options
  );
  const radius = get(rootValue, radiusPath);
  const handleUpdateRadius = (key: string, value: number) => {
    dispatch(
      onUpdateEditBlock({
        path: `${configRoot}.${radiusPath}.` + key,
        value,
      })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <Form.Item
        label={
          <DisplayHighLight>
            {title ||
              i18n.text("common.config.display.panel.title.borderRadius")}
          </DisplayHighLight>
        }
        colon={false}
      >
        <Space.Compact className={classNames(styles.inputsWrap)}>
          <InputNumber
            size={"small"}
            min={0}
            onChange={(value) => handleUpdateRadius("all", value)}
            value={radius?.all}
            style={{ borderRadius: 2 }}
            placeholder={i18n.text(
              "common.config.display.panel.title.borderRadius.placeholder"
            )}
          />
          <InputNumber
            min={0}
            size={"small"}
            value={radius?.topLeft}
            style={{ width: 50 }}
            onChange={(value) => handleUpdateRadius("topLeft", value)}
            controls={false}
            placeholder={i18n.text(
              "common.config.display.panel.title.borderRadiusTopLeft.placeholder"
            )}
          />
          <InputNumber
            min={0}
            size={"small"}
            value={radius?.topRight}
            controls={false}
            onChange={(value) => handleUpdateRadius("topRight", value)}
            style={{ width: 50 }}
            placeholder={i18n.text(
              "common.config.display.panel.title.borderRadiusTopRight.placeholder"
            )}
          />
          <InputNumber
            min={0}
            size={"small"}
            value={radius?.bottomLeft}
            controls={false}
            onChange={(value) => handleUpdateRadius("bottomLeft", value)}
            style={{ width: 50 }}
            placeholder={i18n.text(
              "common.config.display.panel.title.borderRadiusBottomLeft.placeholder"
            )}
          />
          <InputNumber
            min={0}
            size={"small"}
            controls={false}
            style={{ width: 50 }}
            onChange={(value) => handleUpdateRadius("bottomRight", value)}
            value={radius?.bottomRight}
            placeholder={i18n.text(
              "common.config.display.panel.title.borderRadiusBottomRight.placeholder"
            )}
          />
          <DisplayHighLight className={classNames(styles.unit)}>
            px
          </DisplayHighLight>
        </Space.Compact>
      </Form.Item>
    </DisplayBox>
  );
};

export default BoxBordersRadius;
