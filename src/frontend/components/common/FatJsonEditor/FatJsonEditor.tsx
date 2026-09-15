import React, { useMemo } from "react";
import { JsonEditor, JsonEditorProps } from "json-edit-react";
import styles from "./FatJsonEditor.less";
import { Icon, IconButton, Tip } from "components";
import { IconType } from "enums";
import { basic, dom } from "utils";

import {
  EditOutlined,
  PlusCircleOutlined,
  CopyOutlined,
  CheckCircleOutlined,
  CloseCircleOutlined,
  MinusCircleOutlined,
} from "@ant-design/icons";
import { useI18n } from "hooks";
import { get, isArray, isNumber, omit } from "lodash";
import { useEventListener } from "ahooks";

interface FatJsonEditorProps extends Omit<
  JsonEditorProps,
  "onChange" | "data" | "setData"
> {
  value: object;
  onChange: (value: object) => void;
  highlightPaths?: Array<Array<string | number>>;
  ignoreArrInPath?: boolean;
  onSelectPath?: (path: Array<string | number>) => void;
}

// json编辑器
const FatJsonEditor = (props: FatJsonEditorProps) => {
  const { value, onChange, highlightPaths, onSelectPath, ignoreArrInPath } =
    props;
  const i18n = useI18n();
  const handleChange = (jsonData: object) => {
    onChange(jsonData);
  };
  const jsonId = useMemo(() => {
    return basic.uuid();
  }, []);

  const getParentKeyPath = (ele: Element): string[] => {
    const pe = ele.parentElement;
    const parentInner = dom.findParentElementByClassName(
      "jer-collection-inner",
      pe,
    ) as HTMLElement;
    const parent = parentInner?.previousElementSibling;
    const txtEle = parent?.getElementsByClassName("jer-key-text")?.item(0);
    if (txtEle) {
      const txt = txtEle.firstChild.textContent;
      return [...getParentKeyPath(parent), txt];
    }
    return [];
  };

  useEventListener(
    "click",
    (e) => {
      const clickEle = e.target as HTMLElement;
      if (
        clickEle.offsetParent.className === "jer-collection-header-row" &&
        clickEle.className === "jer-key-text"
      ) {
        const txt = clickEle.firstChild.textContent;
        const parentPath = getParentKeyPath(clickEle.offsetParent);
        const path: string[] = [...parentPath, txt].slice(1);
        let finalPath: Array<string | number> = path;
        if (ignoreArrInPath) {
          const arrIndex: number[] = [];
          let tValue = value;
          let isArr = false;
          finalPath.forEach((item, index) => {
            if (isNumber(item) && isArr) {
              tValue = get(tValue, `[${item}]`);
            } else {
              tValue = get(tValue, item);
            }
            if (isArray(tValue)) {
              isArr = true;
              arrIndex.push(index + 1);
            } else {
              isArr = false;
            }
          });
          const newPath = finalPath.filter((_, idx) => !arrIndex.includes(idx));
          onSelectPath(newPath);
        } else {
          onSelectPath(finalPath);
        }
      }
    },
    { target: document.getElementById(jsonId) },
  );

  const customNodeDefinitions = useMemo(() => {
    if (!onSelectPath) return undefined;
    return [
      {
        condition: () => true,
        element: (props: any) => {
          const { nodeData, children, originalNode } = props;

          return (
            <div
              onClick={(e) => {
                // e.preventDefault();
                e.stopPropagation();
                const rowEle = dom.findParentElementByClassName(
                  "jer-value-main-row",
                  e.target as Element,
                );
                const clickTxtEle = rowEle
                  ?.getElementsByClassName("jer-key-text")
                  ?.item(0);
                // 去掉：号
                let txt = clickTxtEle?.textContent?.slice(0, -1);
                let isCollection = false;
                if (!txt) {
                  const collectionRow = dom.findParentElementByClassName(
                    "jer-collection-header-row",
                    e.target as Element,
                  );
                  const clickTxtEle = collectionRow
                    ?.getElementsByClassName("jer-key-text")
                    ?.item(0);
                  txt = clickTxtEle?.textContent?.slice(0, -1);
                  isCollection = true;
                }
                if (
                  isCollection &&
                  isArray(nodeData.value) &&
                  children?.find((c: { key: string }) => c.key === txt)
                ) {
                  txt = "";
                }
                let finalPath: Array<string | number> = nodeData.path;
                if (
                  (txt && isArray(nodeData.parentData)) ||
                  (txt && isCollection) ||
                  (txt && children?.find((c: { key: string }) => c.key === txt))
                ) {
                  const lastKey = txt;
                  finalPath = finalPath.concat([lastKey]);
                }

                if (ignoreArrInPath) {
                  const arrIndex: number[] = [];
                  let tValue = value;
                  let isArr = false;
                  finalPath.forEach((item, index) => {
                    if (isNumber(item) && isArr) {
                      tValue = get(tValue, `[${item}]`);
                    } else {
                      tValue = get(tValue, item);
                    }
                    if (isArray(tValue)) {
                      isArr = true;
                      arrIndex.push(index + 1);
                    } else {
                      isArr = false;
                    }
                  });
                  const newPath = finalPath.filter(
                    (_, idx) => !arrIndex.includes(idx),
                  );
                  onSelectPath(newPath);
                } else {
                  onSelectPath(finalPath);
                }
              }}
              style={{ display: "contents" }}
            >
              {originalNode || children}
            </div>
          );
        },
        passOriginalNode: true,
      },
    ];
  }, [onSelectPath]);

  // 当前项是否高亮
  const isHighlighted = (path?: Array<string | number>) => {
    if (!highlightPaths || !path) return false;

    const arrIndex: number[] = [];
    if (ignoreArrInPath) {
      let tValue = value;
      let isArr = false;
      path.forEach((item, index) => {
        if (isNumber(item) && isArr) {
          tValue = get(tValue, `[${item}]`);
        } else {
          tValue = get(tValue, item);
        }
        if (isArray(tValue)) {
          isArr = true;
          arrIndex.push(index + 1);
        } else {
          isArr = false;
        }
      });
    }
    const newPath = ignoreArrInPath
      ? path.filter((_, idx) => !arrIndex.includes(idx))
      : path;
    return highlightPaths.some((p) => {
      if (!p || p.length !== newPath.length) return false;
      for (let i = 0; i < p.length; i++) {
        if (String(p[i]) !== String(newPath[i])) return false;
      }
      return true;
    });
  };
  return (
    <JsonEditor
      {...omit(props, ["value", "onChange", "highlightPaths"])}
      className={styles.container}
      data={value}
      id={jsonId}
      setData={handleChange}
      customNodeDefinitions={customNodeDefinitions}
      collapseClickZones={onSelectPath ? ["left"] : undefined}
      theme={{
        fragments: {
          iconAdjust: { fontSize: "100%" },
        },
        styles: {
          iconCopy: "iconAdjust",
          collectionElement: ({ path }: any) => {
            let style: any = {};
            if (isHighlighted(path)) {
              style = {
                backgroundColor: "rgba(230, 218, 87, 0.25)",
                borderRadius: 2,
              };
            }
            if (onSelectPath) {
              style.cursor = "pointer";
            }
            return Object.keys(style).length > 0 ? style : null;
          },
        },
      }}
      icons={{
        chevron: (
          <div className={styles.collapseWrap}>
            <Icon size={18} type={IconType.CHEVRON_DOWN} />
          </div>
        ),
        edit: (
          <Tip text={i18n.text("common.edit")}>
            <IconButton size={24} type={"icon"}>
              <EditOutlined />
            </IconButton>
          </Tip>
        ),
        add: (
          <Tip text={i18n.text("common.add")}>
            <IconButton size={24} type={"icon"}>
              <PlusCircleOutlined />
            </IconButton>
          </Tip>
        ),
        delete: (
          <Tip text={i18n.text("common.delete")}>
            <IconButton size={24} type={"icon"}>
              <MinusCircleOutlined />
            </IconButton>
          </Tip>
        ),
        copy: (
          <Tip text={i18n.text("common.copy")}>
            <IconButton size={24} type={"icon"}>
              <CopyOutlined />
            </IconButton>
          </Tip>
        ),
        ok: (
          <Tip text={i18n.text("common.ok")}>
            <IconButton size={24} type={"icon"}>
              <CheckCircleOutlined />
            </IconButton>
          </Tip>
        ),
        cancel: (
          <Tip text={i18n.text("common.cancel")}>
            <IconButton size={24} type={"icon"}>
              <CloseCircleOutlined />
            </IconButton>
          </Tip>
        ),
      }}
      showIconTooltips={false}
    />
  );
};

export default FatJsonEditor;
