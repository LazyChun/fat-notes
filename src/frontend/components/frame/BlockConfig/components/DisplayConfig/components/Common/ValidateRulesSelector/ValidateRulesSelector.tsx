import React, { useEffect, useMemo, useState } from "react";
import styles from "./ValidateRulesSelector.less";
import { Button, Select, Space, message } from "antd";
import { MinusCircleOutlined, PlusOutlined } from "@ant-design/icons";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import {
  addValidateRule,
  fetchValidateRules,
} from "reducers/settings/componentConfSlice";
import DisplayBox from "../DisplayBox/DisplayBox";
import DisplayHighLight from "../DisplayHighLight/DisplayHightLight";
import ValidateRuleModal from "@/components/frame/SettingsPage/componets/ValidateRulesSettings/components/ValidateRuleModal/ValidateRuleModal";
import { DisplayCollapse } from "../../Common";
import { FatForm } from "components";
interface ValidateRulesSelectorProps {
  value?: string[];
  onChange: (ids: string[]) => void;
  validateTrigger?: string[];
  onValidateTriggerChange?: (triggers: string[]) => void;
  labelTextId?: string;
  placeholderTextId?: string;
}

const ValidateRulesSelector: React.FC<ValidateRulesSelectorProps> = (props) => {
  const {
    value,
    onChange,
    validateTrigger,
    onValidateTriggerChange,
    labelTextId,
    placeholderTextId,
  } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const { validateRules, didLoadValidateRules } = useAppSelector(
    (s) => s.componentConf,
  );
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [pendingId, setPendingId] = useState<string | undefined>(undefined);
  const [selectVisible, setSelectVisible] = useState(false);
  const [selectOpen, setSelectOpen] = useState(false);

  useEffect(() => {
    if (!didLoadValidateRules) {
      dispatch(fetchValidateRules());
    }
  }, [didLoadValidateRules, dispatch]);

  const options = useMemo(() => {
    const selectedSet = new Set(value || []);
    return (validateRules || []).map((r) => ({
      label: r.name,
      value: r.id,
      disabled: selectedSet.has(r.id),
    }));
  }, [validateRules, value]);

  const nameById = useMemo(() => {
    const map = new Map<string, string>();
    (validateRules || []).forEach((r) => map.set(r.id, r.name));
    return map;
  }, [validateRules]);

  const getErrorMessage = (err: unknown) => {
    if (err instanceof Error) return err.message;
    if (typeof err === "string") return err;
    return i18n.text("common.error.unknown");
  };

  const currentValue = value || [];

  const validateTriggerOptions = useMemo(() => {
    return [
      {
        label: i18n.text("block.input.config.validateTrigger.onChange"),
        value: "onChange",
      },
      {
        label: i18n.text("block.input.config.validateTrigger.onBlur"),
        value: "onBlur",
      },
    ];
  }, [i18n]);

  const currentValidateTrigger = useMemo(() => {
    const raw = validateTrigger || [];
    const normalized = raw.map((t) => String(t || "").trim()).filter(Boolean);
    if (normalized.length === 0) return ["onChange"];
    return Array.from(new Set(normalized));
  }, [validateTrigger]);

  return (
    <DisplayCollapse
      title={
        labelTextId
          ? i18n.text(labelTextId)
          : i18n.text("components.validateRules")
      }
    >
      <div className={styles.container}>
        <DisplayBox>
          <Space orientation="vertical" style={{ width: "100%" }} size={8}>
            {onValidateTriggerChange ? (
              <div style={{ width: "100%" }}>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.input.config.validateTrigger")}
                    </DisplayHighLight>
                  }
                >
                  <Select<string[]>
                    mode="multiple"
                    allowClear={true}
                    style={{ width: "100%" }}
                    value={currentValidateTrigger}
                    options={validateTriggerOptions}
                    placeholder={i18n.text(
                      "block.input.config.validateTrigger.placeholder",
                    )}
                    onChange={(next) =>
                      onValidateTriggerChange(Array.isArray(next) ? next : [])
                    }
                  />
                </FatForm.Item>
              </div>
            ) : null}

            <div className={styles.addRow}>
              <Button
                onClick={() => {
                  setSelectVisible(true);
                  setSelectOpen(true);
                }}
                icon={<PlusOutlined />}
                type="primary"
              >
                {i18n.text("components.validateRules.add")}
              </Button>

              {selectVisible ? (
                <Select
                  allowClear={true}
                  style={{ flex: 1, minWidth: 0 }}
                  value={pendingId}
                  options={options}
                  open={selectOpen}
                  placeholder={
                    placeholderTextId
                      ? i18n.text(placeholderTextId)
                      : i18n.text("components.validateRules")
                  }
                  dropdownRender={(menu) => (
                    <div>
                      {menu}
                      <div
                        style={{ padding: 8, borderTop: "1px solid #f0f0f0" }}
                      >
                        <Button
                          type="link"
                          onClick={() => {
                            setSelectOpen(false);
                            setSelectVisible(false);
                            setAddModalOpen(true);
                          }}
                        >
                          {i18n.text("components.validateRules.addCustom")}
                        </Button>
                      </div>
                    </div>
                  )}
                  onDropdownVisibleChange={(open) => {
                    setSelectOpen(open);
                    if (!open) {
                      setSelectVisible(false);
                      setPendingId(undefined);
                    }
                  }}
                  onChange={(id) => {
                    const nextId = typeof id === "string" ? id : undefined;
                    setPendingId(undefined);
                    setSelectOpen(false);
                    setSelectVisible(false);
                    if (!nextId) return;
                    if (currentValue.includes(nextId)) return;
                    onChange([...currentValue, nextId]);
                  }}
                />
              ) : null}
            </div>

            {currentValue.length ? (
              <div className={styles.list}>
                {currentValue.map((id) => (
                  <div key={id} className={styles.listItem}>
                    <div className={styles.itemLabel}>
                      <DisplayHighLight>
                        {nameById.get(id) || id}
                      </DisplayHighLight>
                    </div>
                    <Button
                      type="text"
                      size="small"
                      icon={<MinusCircleOutlined />}
                      onClick={() => {
                        onChange(currentValue.filter((it) => it !== id));
                      }}
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </Space>
        </DisplayBox>

        <ValidateRuleModal
          open={addModalOpen}
          item={null}
          onCancel={() => setAddModalOpen(false)}
          onSubmit={async (values) => {
            try {
              const created = await dispatch(
                addValidateRule({
                  name: values.name,
                  description: values.description ?? null,
                  errorMessage: values.errorMessage ?? null,
                  validateFn: values.validateFn,
                }),
              ).unwrap();
              message.success(i18n.text("systemData.add.success"));
              setAddModalOpen(false);
              const nextIds = Array.from(
                new Set([...currentValue, created.id]),
              );
              onChange(nextIds);
            } catch (e) {
              message.error(getErrorMessage(e));
            }
          }}
        />
      </div>
      <FatForm></FatForm>
    </DisplayCollapse>
  );
};

export default ValidateRulesSelector;
