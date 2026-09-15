import React, { useMemo } from "react";
import { Modal, Input, List, message, Spin, Select, Space } from "antd";
import { useSafeState } from "ahooks";
import { useI18n } from "hooks";
import { requests } from "utils";
import classNames from "classnames";
import styles from "./FlowSelectorModal.less";
import { HighLightText } from "components";

export interface FlowMeta {
  id: string;
  name?: string;
  description?: string;
  version?: string;
  boardId?: string;
  blockId?: string;
  blockType?: string;
  flowType?: string;
}

interface FlowSelectorModalProps {
  open: boolean;
  type?: string;
  onCancel: () => void;
  onConfirm: (selected: FlowMeta, flowData: LogicFlow.Flow) => void;
}

const FlowSelectorModal = (props: FlowSelectorModalProps) => {
  const { open, type, onCancel, onConfirm } = props;
  const i18n = useI18n();

  const [flowItems, setFlowItems] = useSafeState<FlowMeta[]>([]);
  const [flowItemsLoading, setFlowItemsLoading] = useSafeState(false);
  const [flowLoadingConfirm, setFlowLoadingConfirm] = useSafeState(false);
  const [flowSearchValue, setFlowSearchValue] = useSafeState("");
  const [selectedFlowId, setSelectedFlowId] = useSafeState<string>();
  const [selectedFlowTypes, setSelectedFlowTypes] = useSafeState<string[]>([]);

  const loadFlowItems = async () => {
    setFlowItemsLoading(true);
    try {
      const resp = await requests.post<FlowMeta[]>("app/flow/getFlows");
      if (!resp?.isOk) {
        message.error(
          resp?.message || i18n.text("block.flow.node.flowSelector.loadError"),
        );
        return;
      }
      const items = (resp.data || []) as FlowMeta[];
      setFlowItems(items);
    } catch (e) {
      message.error(i18n.text("block.flow.node.flowSelector.loadError"));
    } finally {
      setFlowItemsLoading(false);
    }
  };

  React.useEffect(() => {
    if (open) {
      setFlowSearchValue("");
      setSelectedFlowId(undefined);
      setSelectedFlowTypes(type ? [type] : []);
      if (flowItems.length === 0) {
        loadFlowItems();
      }
    }
  }, [open, type]);

  const flowSelectorTitle = useMemo(() => {
    if (type === "etlFlow") {
      return i18n.text("block.flow.node.flowSelector.title.etlFlow");
    }
    if (type === "screenFlow") {
      return i18n.text("block.flow.node.flowSelector.title.screenFlow");
    }
    return i18n.text("block.flow.node.category.flow");
  }, [type, i18n.locale]);

  const filteredFlowItems = useMemo(() => {
    const keyword = String(flowSearchValue || "")
      .trim()
      .toLowerCase();
    const typeFiltered = flowItems.filter((f) => {
      if (!selectedFlowTypes || selectedFlowTypes.length === 0) return true;
      return selectedFlowTypes.some((selectedType) => {
        if (selectedType === "etlFlow") {
          if (f.flowType || f.blockType) {
            return f.flowType === "etlFlow" || f.blockType === "etlDag";
          }
          return true;
        }
        if (selectedType === "screenFlow") {
          if (f.flowType || f.blockType) {
            return f.flowType === "screenFlow" || f.blockType === "screenTask";
          }
          return true;
        }
        if (selectedType === "thinkFlow") {
          if (f.flowType || f.blockType) {
            return f.flowType === "thinkFlow";
          }
          return true;
        }
        if (f.flowType || f.blockType) {
          return f.flowType === selectedType || f.blockType === selectedType;
        }
        return true;
      });
    });
    if (!keyword) {
      return typeFiltered;
    }
    return typeFiltered.filter((f) => {
      const name = String(f.name || "").toLowerCase();
      const desc = String(f.description || "").toLowerCase();
      return name.includes(keyword) || desc.includes(keyword);
    });
  }, [flowItems, flowSearchValue, selectedFlowTypes]);

  const flowTypeOptions = useMemo(() => {
    const types = new Set<string>();
    if (type) types.add(type);
    flowItems.forEach((f) => {
      if (f.flowType) {
        types.add(f.flowType);
      } else if (f.blockType === "etlDag") {
        types.add("etlFlow");
      } else if (f.blockType === "screenTask") {
        types.add("screenFlow");
      } else if (f.blockType) {
        types.add(f.blockType);
      }
    });
    return Array.from(types).map((t) => ({
      label: i18n.text(`block.flow.node.flowSelector.title.${t}`) || t,
      value: t,
    }));
  }, [flowItems, type, i18n.locale]);

  const handleSelect = async (item: FlowMeta) => {
    if (flowLoadingConfirm) return;
    setSelectedFlowId(item.id);
    setFlowLoadingConfirm(true);
    try {
      const resp = await requests.post<LogicFlow.Flow>("app/flow/getFlowById", {
        flowId: item.id,
      });
      if (!resp?.isOk || !resp.data) {
        message.error(
          resp?.message || i18n.text("block.flow.node.flowSelector.loadError"),
        );
        return;
      }
      onConfirm(item, resp.data);
    } finally {
      setFlowLoadingConfirm(false);
    }
  };

  return (
    <Modal
      title={flowSelectorTitle}
      open={open}
      onCancel={onCancel}
      footer={null}
    >
      <div style={{ display: "flex", gap: 12, marginTop: 24 }}>
        <Space.Compact style={{ width: "100%" }}>
          <Input
            autoFocus
            value={flowSearchValue}
            placeholder={i18n.text(
              "block.flow.node.flowSelector.search.placeholder",
            )}
            onChange={(e) => setFlowSearchValue(e.target.value)}
            allowClear
            style={{ flex: 1 }}
          />
          <Select
            mode="multiple"
            style={{ width: 200 }}
            placeholder={i18n.text("block.flow.node.category.flow")}
            value={selectedFlowTypes}
            maxTagCount={"responsive"}
            onChange={setSelectedFlowTypes}
            options={flowTypeOptions}
            allowClear
          />
        </Space.Compact>
      </div>
      <div className={styles.flowListWrap}>
        <List
          loading={flowItemsLoading}
          size="small"
          dataSource={filteredFlowItems}
          locale={{
            emptyText: i18n.text("block.flow.node.flowSelector.empty"),
          }}
          renderItem={(item) => {
            const active = item.id === selectedFlowId;
            const isLoading = active && flowLoadingConfirm;
            return (
              <List.Item
                className={classNames(styles.flowItem, {
                  [styles.activeFlowItem]: active,
                })}
                onClick={() => handleSelect(item)}
              >
                <div className={styles.flowItemContent}>
                  <div style={{ display: "flex", alignItems: "center" }}>
                    <HighLightText searchText={flowSearchValue}>
                      {item.name || item.id}
                    </HighLightText>
                    {isLoading && (
                      <Spin size="small" style={{ marginLeft: 8 }} />
                    )}
                  </div>
                  {item.description ? (
                    <HighLightText searchText={flowSearchValue}>
                      {item.description}
                    </HighLightText>
                  ) : null}
                </div>
              </List.Item>
            );
          }}
        />
      </div>
    </Modal>
  );
};

export default FlowSelectorModal;
