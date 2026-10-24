import React, { useEffect, useMemo, useState } from "react";
import { Button, Input, Select, message } from "antd";
import { DeleteOutlined, PlusOutlined } from "@ant-design/icons";
import { FatModal } from "components";
import { useI18n } from "hooks";
import { useAppDispatch } from "reducers/store";
import { onSaveBoard, onUpdateBlock } from "reducers/board/boardSlice";
import { basic } from "utils";
import {
  collectFunctionInputBlocks,
  inputBlockLabel,
  isValidSearchPattern,
  normalizeSearchMatchRules,
} from "@/utils/functionSearchMatch";
import styles from "./SearchMatchModal.less";

interface SearchMatchModalProps {
  open: boolean;
  panel: Block.Item;
  blocks: Block.Item[];
  onClose: () => void;
}

interface DraftRule {
  id: string;
  blockId: string;
  pattern: string;
  error?: string;
}

const SearchMatchModal: React.FC<SearchMatchModalProps> = (props) => {
  const { open, panel, blocks, onClose } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const [rows, setRows] = useState<DraftRule[]>([]);
  const [saving, setSaving] = useState(false);

  const inputs = useMemo(
    () => collectFunctionInputBlocks(blocks, panel),
    [blocks, panel],
  );

  useEffect(() => {
    if (!open) return;
    const saved = normalizeSearchMatchRules(
      panel.options?.functionPanel?.searchMatches,
    );
    setRows(
      saved.map((rule) => ({
        id: rule.id,
        blockId: rule.blockId,
        pattern: rule.pattern,
      })),
    );
  }, [open, panel]);

  const inputOptions = useMemo(() => {
    return inputs.map((input, index) => ({
      value: input.id,
      label: inputBlockLabel(input, index),
    }));
  }, [inputs]);

  const updateRow = (id: string, patch: Partial<DraftRule>) => {
    setRows((prev) =>
      prev.map((row) => (row.id === id ? { ...row, ...patch, error: "" } : row)),
    );
  };

  const handleOk = async () => {
    const nextRows = rows.map((row) => ({
      ...row,
      blockId: row.blockId.trim(),
      pattern: row.pattern.trim(),
      error: "",
    }));
    const meaningful = nextRows.filter((row) => row.blockId || row.pattern);
    let valid = true;
    const checked = nextRows.map((row) => {
      if (!row.blockId && !row.pattern) return row;
      if (!row.blockId) {
        valid = false;
        return {
          ...row,
          error: i18n.text("block.functionPanel.searchMatch.input.required"),
        };
      }
      if (!row.pattern) {
        valid = false;
        return {
          ...row,
          error: i18n.text("block.functionPanel.searchMatch.pattern.required"),
        };
      }
      if (!isValidSearchPattern(row.pattern)) {
        valid = false;
        return {
          ...row,
          error: i18n.text("block.functionPanel.searchMatch.pattern.invalid"),
        };
      }
      return row;
    });
    if (!valid) {
      setRows(checked);
      return;
    }

    const seen = new Set<string>();
    const searchMatches = meaningful.filter((row) => {
      const key = `${row.blockId}\n${row.pattern}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map((row) => ({
      id: row.id,
      blockId: row.blockId,
      pattern: row.pattern,
    }));

    const prevPanel = panel.options?.functionPanel;
    const nextItem: Block.Item = {
      ...panel,
      options: {
        ...panel.options,
        functionPanel: {
          ...prevPanel,
          box: prevPanel?.box || { id: `${panel.id}_box`, blocks: [] },
          searchMatches,
        },
      },
    };
    dispatch(onUpdateBlock(nextItem));
    setSaving(true);
    try {
      const saved = await dispatch(onSaveBoard({ id: panel.boardId }));
      if (!onSaveBoard.fulfilled.match(saved)) {
        message.error(
          (typeof saved.payload === "string" && saved.payload) ||
            i18n.text("block.functionPanel.searchMatch.saveFail"),
        );
        return;
      }
      message.success(i18n.text("block.functionPanel.searchMatch.saved"));
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <FatModal
      title={i18n.text("block.functionPanel.searchMatch.title")}
      open={open}
      width={640}
      confirmLoading={saving}
      okText={i18n.text("common.ok")}
      cancelText={i18n.text("common.cancel")}
      onOk={() => void handleOk()}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className={styles.hint}>
        {i18n.text("block.functionPanel.searchMatch.hint")}
      </div>
      {inputs.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text("block.functionPanel.searchMatch.noInput")}
        </div>
      ) : null}
      {rows.length === 0 ? (
        <div className={styles.empty}>
          {i18n.text("block.functionPanel.searchMatch.empty")}
        </div>
      ) : (
        <div className={styles.list}>
          {rows.map((row) => {
            const options =
              row.blockId && !inputOptions.some((item) => item.value === row.blockId)
                ? [
                    {
                      value: row.blockId,
                      label: i18n.text(
                        "block.functionPanel.searchMatch.missingInput",
                      ),
                    },
                    ...inputOptions,
                  ]
                : inputOptions;
            return (
              <div key={row.id}>
                <div className={styles.row}>
                  <Select
                    className={styles.inputSelect}
                    showSearch
                    optionFilterProp="label"
                    popupMatchSelectWidth={280}
                    placeholder={i18n.text(
                      "block.functionPanel.searchMatch.input.placeholder",
                    )}
                    options={options}
                    value={row.blockId || undefined}
                    onChange={(value) =>
                      updateRow(row.id, { blockId: String(value || "") })
                    }
                  />
                  <Input
                    className={styles.pattern}
                    value={row.pattern}
                    placeholder={i18n.text(
                      "block.functionPanel.searchMatch.pattern.placeholder",
                    )}
                    status={row.error ? "error" : undefined}
                    onChange={(event) =>
                      updateRow(row.id, { pattern: event.target.value })
                    }
                  />
                  <Button
                    type="text"
                    danger
                    icon={<DeleteOutlined />}
                    aria-label={i18n.text(
                      "block.functionPanel.searchMatch.remove",
                    )}
                    onClick={() =>
                      setRows((prev) => prev.filter((item) => item.id !== row.id))
                    }
                  />
                </div>
                {row.error ? (
                  <div className={styles.fieldError}>{row.error}</div>
                ) : null}
              </div>
            );
          })}
        </div>
      )}
      <Button
        icon={<PlusOutlined />}
        disabled={inputs.length === 0}
        onClick={() =>
          setRows((prev) =>
            prev.concat({
              id: basic.uuid(),
              blockId: inputs.length === 1 ? inputs[0].id : "",
              pattern: "",
            }),
          )
        }
      >
        {i18n.text("block.functionPanel.searchMatch.add")}
      </Button>
    </FatModal>
  );
};

export default SearchMatchModal;
