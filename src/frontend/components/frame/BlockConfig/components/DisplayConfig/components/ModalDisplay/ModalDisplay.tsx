import React from "react";
import classNames from "classnames";
import styles from "./ModalDisplay.less";
import {
  DisplayBox,
  DisplayCollapse,
  DisplayHighLight,
  ModalFooterDisplay,
  PanelDisplay,
} from "../Common";
import { useI18n } from "hooks";
import { ColorSelector, FatForm, IconSelector } from "components";
import { Input, InputNumber, Switch } from "antd";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";

const ModalDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );
  const modalConf = currentBlock?.options?.modal;

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.modal.config.basic")}>
        <FatForm style={{ marginTop: 16 }}>
          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.title")}
                </DisplayHighLight>
              }
            >
              <Input
                allowClear={true}
                style={{ width: 240 }}
                value={modalConf?.title || ""}
                placeholder={i18n.text("block.modal.config.title.placeholder")}
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.title",
                      value: e.target.value || undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.titleColor")}
                </DisplayHighLight>
              }
            >
              <ColorSelector
                type={"text"}
                allowClear={true}
                value={modalConf?.titleColor}
                onSelect={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.titleColor",
                      value: v || undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.closeIcon")}
                </DisplayHighLight>
              }
            >
              <IconSelector
                value={modalConf?.closeIcon}
                placeholder={i18n.text(
                  "block.modal.config.closeIcon.placeholder",
                )}
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.closeIcon",
                      value: v || undefined,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.width")}
                </DisplayHighLight>
              }
            >
              <InputNumber
                min={200}
                max={1600}
                style={{ width: 240 }}
                value={
                  typeof modalConf?.width === "number" ? modalConf.width : 800
                }
                onChange={(v) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.width",
                      value: typeof v === "number" ? v : 800,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.height")}
                </DisplayHighLight>
              }
            >
              <Input
                style={{ width: 240 }}
                value={String(modalConf?.height ?? "60vh")}
                placeholder={i18n.text(
                  "block.modal.config.height.placeholder",
                )}
                onChange={(e) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.height",
                      value: e.target.value || "60vh",
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.centered")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={!!modalConf?.centered}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.centered",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.closable")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={modalConf?.closable !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.closable",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.keyboard")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={modalConf?.keyboard !== false}
                onChange={(checked) =>
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.keyboard",
                      value: checked,
                    }),
                  )
                }
              />
            </FatForm.Item>
          </DisplayBox>

          <DisplayBox>
            <FatForm.Item
              label={
                <DisplayHighLight>
                  {i18n.text("block.modal.config.mask")}
                </DisplayHighLight>
              }
            >
              <Switch
                checked={modalConf?.mask !== false}
                onChange={(checked) => {
                  dispatch(
                    onUpdateEditBlock({
                      path: "options.modal.mask",
                      value: checked,
                    }),
                  );
                  if (!checked) {
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.modal.maskClosable",
                        value: false,
                      }),
                    );
                  }
                }}
              />
            </FatForm.Item>
          </DisplayBox>

          {modalConf?.mask !== false ? (
            <DisplayBox>
              <FatForm.Item
                label={
                  <DisplayHighLight>
                    {i18n.text("block.modal.config.maskClosable")}
                  </DisplayHighLight>
                }
              >
                <Switch
                  checked={modalConf?.maskClosable !== false}
                  onChange={(checked) =>
                    dispatch(
                      onUpdateEditBlock({
                        path: "options.modal.maskClosable",
                        value: checked,
                      }),
                    )
                  }
                />
              </FatForm.Item>
            </DisplayBox>
          ) : null}
        </FatForm>
      </DisplayCollapse>
      <DisplayCollapse title={i18n.text("block.modal.config.footer")}>
        <FatForm style={{ marginTop: 16 }}>
          <ModalFooterDisplay />
        </FatForm>
      </DisplayCollapse>
      <PanelDisplay />
    </div>
  );
};

export default ModalDisplay;
