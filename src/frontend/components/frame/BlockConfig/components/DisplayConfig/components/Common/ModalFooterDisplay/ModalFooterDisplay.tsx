import React from "react";
import styles from "./ModalFooterDisplay.less";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { DisplayBox, DisplayHighLight } from "../";
import { FatForm } from "components";
import { Input, Select, Switch } from "antd";

const okTypeOptions: {
  value: NonNullable<BlockOptions.ModalFooter["okType"]>;
  label: string;
}[] = [
  { value: "primary", label: "primary" },
  { value: "info", label: "info" },
  { value: "success", label: "success" },
  { value: "warning", label: "warning" },
  { value: "danger", label: "danger" },
  { value: "link", label: "link" },
];

const ModalFooterDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const footerConf = useAppSelector(
    (state) => state.blockEdit.currentBlock?.options?.modal?.footer,
  );

  const showFooter = footerConf?.show ?? false;
  const showOkButton = footerConf?.showOkButton !== false;
  const showCancelButton = footerConf?.showCancelButton !== false;

  const handleUpdate = (key: keyof BlockOptions.ModalFooter, value: unknown) => {
    dispatch(
      onUpdateEditBlock({
        path: `options.modal.footer.${key}`,
        value,
      }),
    );
  };

  return (
    <div className={styles.container}>
      <DisplayBox>
        <FatForm.Item
          label={
            <DisplayHighLight>
              {i18n.text("block.modal.config.footer.show")}
            </DisplayHighLight>
          }
        >
          <Switch
            checked={showFooter}
            onChange={(checked) => handleUpdate("show", checked)}
          />
        </FatForm.Item>
      </DisplayBox>

      {!showFooter ? null : (
        <>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.footer.showOkButton")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={showOkButton}
                onChange={(checked) => handleUpdate("showOkButton", checked)}
              />
            </FatForm.Item>
          </DisplayBox>

          {!showOkButton ? null : (
            <>
              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.modal.config.footer.okButtonText")}
                    </DisplayHighLight>
                  }
                >
                  <Input
                    allowClear={true}
                    style={{ width: 240 }}
                    value={footerConf?.okButtonText || ""}
                    placeholder={i18n.text("common.ok")}
                    onChange={(e) =>
                      handleUpdate("okButtonText", e.target.value || undefined)
                    }
                  />
                </FatForm.Item>
              </DisplayBox>

              <DisplayBox>
                <FatForm.Item
                  label={
                    <DisplayHighLight>
                      {i18n.text("block.modal.config.footer.okType")}
                    </DisplayHighLight>
                  }
                >
                  <Select
                    style={{ width: 240 }}
                    value={footerConf?.okType || "primary"}
                    options={okTypeOptions.map((item) => ({
                      ...item,
                      label: i18n.text(
                        `block.modal.config.footer.okType.${item.value}`,
                      ),
                    }))}
                    onChange={(v) =>
                      handleUpdate(
                        "okType",
                        v as NonNullable<BlockOptions.ModalFooter["okType"]>,
                      )
                    }
                  />
                </FatForm.Item>
              </DisplayBox>
            </>
          )}

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.footer.showCancelButton")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={showCancelButton}
                onChange={(checked) =>
                  handleUpdate("showCancelButton", checked)
                }
              />
            </FatForm.Item>
          </DisplayBox>

          {!showCancelButton ? null : (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.modal.config.footer.cancelButtonText")}
                  </DisplayHighLight>
                }
              >
                <Input
                  allowClear={true}
                  style={{ width: 240 }}
                  value={footerConf?.cancelButtonText || ""}
                  placeholder={i18n.text("common.cancel")}
                  onChange={(e) =>
                    handleUpdate(
                      "cancelButtonText",
                      e.target.value || undefined,
                    )
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          )}
        </>
      )}
    </div>
  );
};

export default ModalFooterDisplay;
