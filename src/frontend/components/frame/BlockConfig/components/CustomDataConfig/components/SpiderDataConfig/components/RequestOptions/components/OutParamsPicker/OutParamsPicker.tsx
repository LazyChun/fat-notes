import React, { useEffect, useMemo } from "react";
import styles from "./OutParamsPicker.less";
import { Button, Select } from "antd";
import { useI18n } from "hooks";
import { FatForm, FatJsonEditor, Tip } from "components";
import { When } from "react-if";
import { EditOutlined, PlusOutlined, RedoOutlined } from "@ant-design/icons";
import { MockOutParamsInputModal, OutParamsSelector } from "./components";
import { useSafeState } from "ahooks";
import { text } from "utils";
import { cloneDeep, get, head, isArray, isObject, keysIn } from "lodash";

interface OutParamsPickerProps {
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
}

const OutParamsPicker = (props: OutParamsPickerProps) => {
  const { spiderConf, onChange } = props;
  const i18n = useI18n();
  const [outParamsResp, setOutParamsResp] = useSafeState<object | object[]>();
  const [loading, setLoading] = useSafeState(false);
  // 查询出参
  const qryOutParams = async () => {
    if (!spiderConf.url) {
      return;
    }
    setLoading(true);
    if (spiderConf.requestType === "post") {
      const resp = await $.post(spiderConf.url, spiderConf.postParams);
      if (resp.isOk) {
        setOutParamsResp(resp);
      } else {
        $.error(resp.message);
      }
    } else if (spiderConf.requestType === "get") {
      const resp = await $.get(spiderConf.url);
      if (resp.isOk) {
        setOutParamsResp(resp);
      } else {
        $.error(resp.message);
      }
    }

    setLoading(false);
  };

  useEffect(() => {
    qryOutParams();
  }, []);

  const respJson = useMemo(() => {
    const jsonData =
      spiderConf.outParamsType === "mock" ? spiderConf.mockResp : outParamsResp;
    return text.mergeChildrenToOne(cloneDeep(jsonData));
  }, [spiderConf, outParamsResp]);

  const selectedPaths = useMemo(() => {
    return spiderConf.outParams.map((item) => item.path);
  }, [spiderConf.outParams]);

  const allPaths: Array<string | number>[] = useMemo(() => {
    const collectPaths = (
      value: any,
      path: Array<string | number>,
      acc: Array<Array<string | number>>,
    ): Array<Array<string | number>> => {
      if (path.length > 0) {
        acc.push(path);
      }
      if (value === null || value === undefined) {
        return acc;
      }
      if (isArray(value)) {
        return collectPaths(head(value), path, acc);
      }
      if (isObject(value)) {
        keysIn(value).forEach((k) => {
          collectPaths((value as any)[k], [...path, k], acc);
        });
        return acc;
      }
      return acc;
    };
    const raw = collectPaths(cloneDeep(respJson), [], []);
    const uniq = new Set<string>();
    raw.forEach((p) => uniq.add(p.map(String).join(",")));
    return Array.from(uniq).map((s) => s.split(","));
  }, [respJson]);

  const handleSelectPath = (path: Array<string | number>) => {
    if (selectedPaths.find((p) => p.join(",") === path.join(","))) {
      const newOutParams = spiderConf.outParams.filter((param) => {
        // 过滤掉自己和子级
        if (
          param.path.join(",").indexOf(path.join(",") + ",") >= 0 ||
          param.path.join(",") === path.join(",")
        ) {
          return false;
        }
        // 过滤掉父级
        if (path.join(",").indexOf(param.path.join(",") + ",") >= 0) {
          return false;
        }

        return true;
      });
      onChange("outParams", newOutParams);
    } else {
      const newOutParams: BlockOptions.OutParam[] = allPaths
        .filter(
          (p) =>
            p.join(",").indexOf(path.join(",") + ",") >= 0 ||
            p.join(",") === path.join(","),
        )
        .map((p) => {
          let dataType = "";
          let vJson: any = respJson;
          p.forEach((key) => {
            const base = isArray(vJson) ? head(vJson) : vJson;
            const v = get(base as any, key as any);
            if (isArray(v)) {
              dataType = typeof head(v);
              vJson = head(v);
            } else {
              dataType = v === null ? "null" : typeof v;
              vJson = v;
            }
          });
          const newOutParam: BlockOptions.OutParam = {
            path: p.map((item) => String(item)),
            dataType: dataType,
          };
          return newOutParam;
        });
      const nextSelected = new Set<string>(
        [...selectedPaths, ...newOutParams.map((op) => op.path)].map((p) =>
          p.join(","),
        ),
      );
      const valueAtPath = (p: Array<string>) => {
        let node: any = respJson;
        p.forEach((k) => {
          const base = isArray(node) ? head(node) : node;
          node = get(base as any, k as any);
        });
        return node;
      };
      const isLeafPath = (p: Array<string>) => {
        const v = valueAtPath(p);
        return v === null || v === undefined || (!isObject(v) && !isArray(v));
      };
      const leafPathsUnder = (parentStr: string) => {
        return allPaths
          .filter((ap) => {
            const s = ap.join(",");
            return s === parentStr || s.startsWith(parentStr + ",");
          })
          .map((ap) => ap.map(String))
          .filter((ap) => isLeafPath(ap));
      };
      const ancestorPaths: Array<Array<string>> = [];
      for (let i = 1; i <= path.length; i++) {
        ancestorPaths.push(path.slice(0, i).map((k) => String(k)) as string[]);
      }
      const autoParentParams: BlockOptions.OutParam[] = [];
      for (let i = ancestorPaths.length - 1; i >= 0; i--) {
        const parent = ancestorPaths[i];
        const parentStr = parent.join(",");
        const leaves = leafPathsUnder(parentStr);
        const allChecked =
          leaves.length > 0 &&
          leaves.every((lp) => nextSelected.has(lp.join(",")));
        if (allChecked) {
          let dataType = "";
          let vNode: any = respJson;
          parent.forEach((k) => {
            const b = isArray(vNode) ? head(vNode) : vNode;
            const v = get(b as any, k as any);
            if (isArray(v)) {
              dataType = typeof head(v);
              vNode = head(v);
            } else {
              dataType = v === null ? "null" : typeof v;
              vNode = v;
            }
          });
          autoParentParams.push({ path: parent, dataType });
          nextSelected.add(parentStr);
        }
      }
      const uniq = new Map<string, BlockOptions.OutParam>();
      [...spiderConf.outParams, ...newOutParams, ...autoParentParams].forEach(
        (op) => {
          const k = op.path.join(",");
          if (!uniq.has(k)) {
            uniq.set(k, op);
          }
        },
      );
      onChange("outParams", Array.from(uniq.values()));
    }
  };

  return (
    <FatForm.Item label={i18n.text("block.spider.query.outParams.title")}>
      <div className={styles.content} onMouseEnter={() => qryOutParams()}>
        <div className={styles.cascaderInputWrap}>
          <OutParamsSelector
            outJson={respJson}
            onChange={onChange}
            spiderConf={spiderConf}
          />
          <Select
            value={spiderConf.outParamsType}
            style={{ width: 100 }}
            onSelect={(v) => onChange("outParamsType", v)}
          >
            <Select.Option value={"query"}>
              <Tip
                text={i18n.text(
                  "block.spider.query.outParams.outType.query.hint",
                )}
              >
                {i18n.text("block.spider.query.outParams.outType.query")}{" "}
              </Tip>
            </Select.Option>

            <Select.Option value={"mock"}>
              <Tip
                text={i18n.text(
                  "block.spider.query.outParams.outType.mock.hint",
                )}
              >
                {i18n.text("block.spider.query.outParams.outType.mock")}
              </Tip>
            </Select.Option>
          </Select>
          <When condition={spiderConf.outParamsType === "query"}>
            <Button
              icon={<RedoOutlined />}
              type={"link"}
              loading={loading}
              disabled={loading}
              onClick={() => !loading && qryOutParams()}
            >
              {i18n.text("block.spider.query.outParams.outType.query.button")}
            </Button>
          </When>
          <When condition={spiderConf.outParamsType === "mock"}>
            <MockOutParamsInputModal
              onChange={onChange}
              spiderConf={spiderConf}
            >
              <Button
                icon={
                  spiderConf?.mockResp ? <EditOutlined /> : <PlusOutlined />
                }
                type={"link"}
              >
                {i18n.text("block.spider.query.outParams.outType.mock.button")}
              </Button>
            </MockOutParamsInputModal>
          </When>
        </div>
        <FatJsonEditor
          restrictAdd={true}
          restrictDelete={true}
          restrictDrag={true}
          restrictEdit={true}
          viewOnly
          rootName={i18n.text("common.params.out")}
          value={respJson}
          ignoreArrInPath={true}
          onSelectPath={(path) => {
            handleSelectPath(path);
          }}
          onChange={() => null}
          highlightPaths={selectedPaths}
        />
      </div>
    </FatForm.Item>
  );
};

export default OutParamsPicker;
