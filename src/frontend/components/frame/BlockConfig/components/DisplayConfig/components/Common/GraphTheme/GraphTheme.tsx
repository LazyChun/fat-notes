import React from "react";
import classNames from "classnames";
import styles from "./GraphTheme.less";
import { DisplayBox, DisplayHighLight } from "../../Common";
import SelectOptionIcon, {
  iconOptionItemClassName,
  iconSelectClassName,
} from "../SelectOptionIcon/SelectOptionIcon";
import { FatForm } from "components";
import { Select } from "antd";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { IconType } from "enums";

// 图标主题颜色
const GraphTheme = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock
  );
  const handleChangeTheme = (theme: string) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.graphTheme", value: theme })
    );
  };
  return (
    <DisplayBox className={classNames(styles.container)}>
      <FatForm.Item
        label={
          <DisplayHighLight>
            {i18n.text("block.trend.config.graphTheme.title")}
          </DisplayHighLight>
        }
      >
        <Select
          className={iconSelectClassName}
          value={currentBlock?.commonOptions?.graphTheme || "classic"}
          onSelect={(v) => handleChangeTheme(v)}
        >
          <Select.Option value={"classic"}>
            <span className={iconOptionItemClassName}>
              <SelectOptionIcon type={IconType.THEME_CLASSIC} />
              <DisplayHighLight>
                {i18n.text("block.trend.config.graphTheme.classic")}
              </DisplayHighLight>
            </span>
          </Select.Option>
          <Select.Option value={"cold"}>
            <span className={iconOptionItemClassName}>
              <SelectOptionIcon type={IconType.THEME_COLD} />
              <DisplayHighLight>
                {i18n.text("block.trend.config.graphTheme.cold")}
              </DisplayHighLight>
            </span>
          </Select.Option>
          <Select.Option value={"hot"}>
            <span className={iconOptionItemClassName}>
              <SelectOptionIcon type={IconType.THEME_HOT} />
              <DisplayHighLight>
                {i18n.text("block.trend.config.graphTheme.hot")}
              </DisplayHighLight>
            </span>
          </Select.Option>
        </Select>
      </FatForm.Item>
    </DisplayBox>
  );
};

export default GraphTheme;
