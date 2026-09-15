import React from "react";
import { Button, Input, Space, Switch } from "antd";
import { useI18n } from "hooks";
import { IconButton } from "components";
import DisplayBox from "../DisplayBox/DisplayBox";
import DisplayCollapse from "../DisplayCollapse/DisplayCollapse";
import DisplayHighLight from "../DisplayHighLight/DisplayHightLight";
import { DeleteOutlined } from "@ant-design/icons";

interface OptionLike {
  id?: string;
  label?: string;
  value: BlockOptions.InputValue;
  disabled?: boolean;
}

type OptionPatch = Partial<Pick<OptionLike, "label" | "value" | "disabled">>;

interface SelectOptionsDisplayProps<T extends OptionLike> {
  options: T[];
  onAddOption: () => void;
  onDeleteOption: (optionIndex: number) => void;
  onUpdateOption: (optionIndex: number, patch: OptionPatch) => void;
}

const SelectOptionsDisplay = <T extends OptionLike>(
  props: SelectOptionsDisplayProps<T>,
) => {
  const { options, onAddOption, onDeleteOption, onUpdateOption } = props;
  const i18n = useI18n();

  return (
    <DisplayCollapse title={i18n.text("block.select.config.options")}>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {options.map((o, optionIndex) => {
          const optionId = o.id || String(optionIndex);
          return (
            <DisplayBox key={optionId}>
              <Space orientation="vertical" style={{ width: "100%" }} size={8}>
                <Space style={{ width: "100%" }} size={8}>
                  <Input
                    allowClear={true}
                    placeholder={i18n.text(
                      "block.select.config.options.label",
                    )}
                    value={o.label ?? ""}
                    onChange={(e) =>
                      onUpdateOption(optionIndex, {
                        label: e.target.value,
                      })
                    }
                  />
                  <Input
                    allowClear={true}
                    placeholder={i18n.text(
                      "block.select.config.options.value",
                    )}
                    value={String(o.value ?? "")}
                    onChange={(e) =>
                      onUpdateOption(optionIndex, {
                        value: e.target.value,
                      })
                    }
                  />
                  <Space size={4}>
                    <span style={{ whiteSpace: "nowrap" }}>
                      <DisplayHighLight>
                        {i18n.text("block.select.config.options.disabled")}
                      </DisplayHighLight>
                    </span>
                    <Switch
                      checked={!!o.disabled}
                      size={"small"}
                      onChange={(checked) =>
                        onUpdateOption(optionIndex, { disabled: checked })
                      }
                    />
                  </Space>
                  <IconButton
                    size={24}
                    type="icon"
                    onClick={() => onDeleteOption(optionIndex)}
                  >
                    <DeleteOutlined />
                  </IconButton>
                </Space>
              </Space>
            </DisplayBox>
          );
        })}
        <Button type="dashed" onClick={onAddOption}>
          {i18n.text("block.select.config.options.add")}
        </Button>
      </div>
    </DisplayCollapse>
  );
};

export default SelectOptionsDisplay;
