import React from "react";
import { DisplayBox, DisplayHighLight } from "../../../../Common";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { useI18n } from "hooks";
import { FatForm, Tip } from "components";
import { Space, Switch } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";

const NumericalConversion = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const base = useAppSelector(
    (state) => state.blockEdit.currentBlock.commonOptions
  );

  // 修改转换配置
  const handleChangeConversion = (c: boolean) => {
    dispatch(
      onUpdateEditBlock({ path: "commonOptions.numberConversion", value: c })
    );
  };
  return (
    <DisplayBox>
      <FatForm.Item
        label={
          <Space>
            <DisplayHighLight>
              {i18n.text("block.query.format.numericalConversion")}
            </DisplayHighLight>
            <Tip
              text={i18n.text("block.query.format.numericalConversion.hint")}
            >
              <span>
                <InfoCircleOutlined />
              </span>
            </Tip>
          </Space>
        }
      >
        <Switch
          value={!!base?.numberConversion}
          onChange={(v) => handleChangeConversion(v)}
        />
      </FatForm.Item>
    </DisplayBox>
  );
};

export default NumericalConversion;
