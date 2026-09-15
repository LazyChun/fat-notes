/*
 * K线图自定义连线配置：用户可添加多条自定义叠加线(如MA5、MA10等)
 */
import React from "react";
import { Select, Space, Switch, Button, Input, InputNumber } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { FatForm, ColorSelector } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { basic } from "utils";
import { DisplayCollapse, DisplayBox, DisplayHighLight } from "../../../Common";
import styles from "./CandlestickCustomLines.less";

const DEFAULT_COLORS = [
  "#faad14",
  "#1677ff",
  "#52c41a",
  "#eb2f96",
  "#722ed1",
  "#13c2c2",
  "#fa541c",
  "#2f54eb",
];

// K线图自定义连线配置
const CandlestickCustomLines = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const queries =
    useAppSelector(
      (state) => state.blockEdit.currentBlock?.reqParams?.queries,
    ) || [];
  const customLines: BlockOptions.CandlestickCustomLine[] =
    useAppSelector(
      (state) =>
        state.blockEdit.currentBlock?.options?.candlestick?.customLines,
    ) || [];

  const updateLines = (newLines: BlockOptions.CandlestickCustomLine[]) => {
    dispatch(
      onUpdateEditBlock({
        path: "options.candlestick.customLines",
        value: newLines,
      }),
    );
  };

  const handleAdd = () => {
    const newLine: BlockOptions.CandlestickCustomLine = {
      id: basic.uuid(8),
      name: "",
      color: DEFAULT_COLORS[customLines.length % DEFAULT_COLORS.length],
      width: 1.5,
      show: true,
    };
    updateLines([...customLines, newLine]);
  };

  const handleRemove = (lineId: string) => {
    updateLines(customLines.filter((l) => l.id !== lineId));
  };

  const handleUpdate = (
    lineId: string,
    key: keyof BlockOptions.CandlestickCustomLine,
    value: string | number | boolean | undefined,
  ) => {
    updateLines(
      customLines.map((l) => (l.id === lineId ? { ...l, [key]: value } : l)),
    );
  };

  return (
    <DisplayCollapse
      defaultExpand={false}
      title={i18n.text("block.candlestick.display.customLines.title")}
    >
      <FatForm>
        <div className={styles.content}>
          {customLines.map((line) => (
            <div key={line.id} className={styles.lineItem}>
              <div className={styles.lineHeader}>
                <Switch
                  size="small"
                  checked={line.show !== false}
                  onChange={(v) => handleUpdate(line.id, "show", v)}
                />
                <Input
                  size="small"
                  className={styles.nameInput}
                  value={line.name}
                  placeholder={i18n.text(
                    "block.candlestick.display.customLines.namePlaceholder",
                  )}
                  onChange={(e) =>
                    handleUpdate(line.id, "name", e.target.value)
                  }
                />
                <ColorSelector
                  value={line.color}
                  onSelect={(v) => handleUpdate(line.id, "color", v)}
                  type={"textBg"}
                  size={22}
                />
                <Button
                  type="text"
                  size="small"
                  danger
                  icon={<DeleteOutlined />}
                  onClick={() => handleRemove(line.id)}
                />
              </div>
              <div className={styles.lineBody}>
                <DisplayBox>
                  <FatForm.Item
                    label={
                      <DisplayHighLight>
                        {i18n.text(
                          "block.candlestick.display.customLines.query",
                        )}
                      </DisplayHighLight>
                    }
                  >
                    <Select
                      size="small"
                      value={line.queryId}
                      onSelect={(v: string) =>
                        handleUpdate(line.id, "queryId", v)
                      }
                      placeholder={i18n.text(
                        "block.candlestick.display.mapping.placeholder",
                      )}
                      allowClear
                      onClear={() => handleUpdate(line.id, "queryId", "")}
                    >
                      {queries.map((query) => (
                        <Select.Option key={query.id} value={query.id}>
                          <Space>
                            <div className={styles.label}>{query.refId}</div>
                          </Space>
                        </Select.Option>
                      ))}
                    </Select>
                  </FatForm.Item>
                </DisplayBox>
                <DisplayBox>
                  <FatForm.Item
                    label={
                      <DisplayHighLight>
                        {i18n.text(
                          "block.candlestick.display.customLines.width",
                        )}
                      </DisplayHighLight>
                    }
                  >
                    <InputNumber
                      size="small"
                      min={0.5}
                      max={10}
                      step={0.5}
                      value={line.width ?? 1.5}
                      onChange={(v) => handleUpdate(line.id, "width", v ?? 1.5)}
                    />
                  </FatForm.Item>
                </DisplayBox>
              </div>
            </div>
          ))}
          <Button
            type="dashed"
            size="small"
            block
            icon={<PlusOutlined />}
            onClick={handleAdd}
          >
            {i18n.text("block.candlestick.display.customLines.add")}
          </Button>
        </div>
      </FatForm>
    </DisplayCollapse>
  );
};

export default CandlestickCustomLines;
