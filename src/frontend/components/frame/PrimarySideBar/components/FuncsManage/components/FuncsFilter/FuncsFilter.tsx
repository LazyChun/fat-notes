import React, { useMemo, useState } from "react";
import styles from "./FuncsFilter.less";
import classNames from "classnames";
import { Checkbox, Empty, Input, Popover, Tag } from "antd";
import { useI18n } from "hooks";
import { SearchOutlined } from "@ant-design/icons";
import { Icon, Tip } from "components";
import { IconType } from "enums";
import { When } from "react-if";
import { useAppSelector } from "reducers/store";

export interface FuncsFilterValue {
  searchText: string;
  tags: string[];
}

interface FuncsFilterProps {
  value: FuncsFilterValue;
  tagOptions?: string[];
  onChange: (next: FuncsFilterValue) => void;
}

const FuncsFilter = (props: FuncsFilterProps) => {
  const { value, tagOptions, onChange } = props;
  const i18n = useI18n();
  const systemTags = useAppSelector((state) => state.systemData.tags);
  const [openTags, setOpenTags] = useState(false);
  const [tagSearchText, setTagSearchText] = useState("");

  const tagsOptions = useMemo(() => {
    return (tagOptions || []).map((t) => {
      const found = systemTags.find((st) => st.id === t);
      return {
        label: found ? found.name : t,
        value: t,
        color: found ? found.color : undefined,
      };
    });
  }, [tagOptions, systemTags]);

  const filteredTagOptions = useMemo(() => {
    const q = tagSearchText.trim().toLowerCase();
    if (!q) return tagsOptions;
    return tagsOptions.filter((t) =>
      String(t.label || "")
        .toLowerCase()
        .includes(q),
    );
  }, [tagSearchText, tagsOptions]);

  const handleRemoveTag = (tag: string) => {
    const nextTags = value.tags.filter((t) => t !== tag);
    onChange({ ...value, tags: nextTags });
  };

  const handleToggleTag = (tag: string, checked: boolean) => {
    const current = value.tags || [];
    const nextTags = checked
      ? Array.from(new Set([...current, tag]))
      : current.filter((t) => t !== tag);
    onChange({ ...value, tags: nextTags });
  };

  const hasTags = (value.tags || []).length > 0;

  return (
    <div className={styles.container}>
      <div className={styles.toolbar}>
        <Input
          allowClear
          className={styles.search}
          value={value.searchText}
          onChange={(e) => onChange({ ...value, searchText: e.target.value })}
          placeholder={i18n.text("common.search.placeholder")}
          prefix={<SearchOutlined className={styles.searchIcon} />}
        />
        <Popover
          open={openTags}
          onOpenChange={setOpenTags}
          trigger="click"
          placement="bottomRight"
          getPopupContainer={() => document.body}
          content={
            <div className={styles.tagPopover}>
              <Input
                value={tagSearchText}
                onChange={(e) => setTagSearchText(e.target.value)}
                allowClear
                size="small"
                placeholder={i18n.text("common.search.placeholder")}
                className={styles.tagSearch}
              />
              <div className={styles.tagList}>
                {filteredTagOptions.length ? (
                  filteredTagOptions.map((t) => {
                    const tag = String(t.value || "");
                    const checked = (value.tags || []).includes(tag);
                    return (
                      <div
                        key={tag}
                        className={styles.tagRow}
                        onClick={() => handleToggleTag(tag, !checked)}
                      >
                        <Checkbox checked={checked} />
                        <div className={styles.tagLabel} title={t.label}>
                          {t.label}
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className={styles.tagEmpty}>
                    <Empty
                      image={Empty.PRESENTED_IMAGE_SIMPLE}
                      description={i18n.text("common.data.empty.now")}
                    />
                  </div>
                )}
              </div>
            </div>
          }
        >
          <span className={styles.tagTrigger}>
            <Tip type="tooltip" text={"选择标签进行过滤"}>
              <Icon
                button
                noStopPropagation
                type={IconType.TAG}
                size={16}
                buttonClass={classNames(styles.tagBtn, {
                  [styles.tagBtnActive]: hasTags,
                })}
              />
            </Tip>
          </span>
        </Popover>
      </div>
      <When condition={hasTags}>
        <div className={styles.selectedTags}>
          {value.tags.map((t) => {
            const found = systemTags.find((st) => st.id === t);
            return (
              <Tag
                key={t}
                color={found?.color || undefined}
                closable
                onClose={(e) => {
                  e.preventDefault();
                  handleRemoveTag(t);
                }}
              >
                {found ? found.name : t}
              </Tag>
            );
          })}
        </div>
      </When>
    </div>
  );
};

export default FuncsFilter;
