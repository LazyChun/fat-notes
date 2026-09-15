import React, { useEffect, useMemo } from "react";
import styles from "./UrlInput.less";
import { LinkInput, UrlParams } from "./components";
import { urlPath } from "utils";
import { When } from "react-if";
import { head, isEmpty } from "lodash";
import { useSafeState } from "ahooks";
import { useDbs, useFuncs, useI18n } from "hooks";
import { useAppSelector } from "reducers/store";

interface UrlInputProps {
  url: string;

  action: Block.Action;
  onUpdateLinkParams: (params: {
    [key: string]: string | Block.ActionUrlDimensionParam[];
  }) => void;
}

const UrlInput = (props: UrlInputProps) => {
  const { url, action, onUpdateLinkParams } = props;
  const i18n = useI18n();
  const [value, setValue] = useSafeState("");
  // url参数列表
  const urlParams = useMemo(() => {
    return urlPath.getUrlParams(value);
  }, [value]);

  const currentBlock = useAppSelector(
    (state) => state.blockAction.currentBlock
  );
  const queries = currentBlock.reqParams.queries;
  const { dimensions } = useFuncs({ queries });
  const { getDsColByDsColumnId } = useDbs();
  // 下拉参数选择
  const paramsOptions = useMemo(() => {
    let options = [
      {
        label: "endTime",
        value: "endTime",
        desc: i18n.text("action.url.option.endTime"),
      },
      {
        label: "startTime",
        value: "startTime",
        desc: i18n.text("action.url.option.startTime"),
      },
    ];
    dimensions.forEach((d) => {
      const query = queries.find((q) => q.id === d.queryId);
      const dsCol = getDsColByDsColumnId(query, d.dsColumnId);
      if (dsCol) {
        options.push({
          label: dsCol.name + "ID",
          value: dsCol.id + "_dimID",
          desc: i18n.text("action.url.option.clickDimensionID"),
        });
        options.push({
          label: dsCol.name,
          value: dsCol.id,
          desc: i18n.text("action.url.option.clickDimension"),
        });
      }
    });
    return options;
  }, [dimensions]);

  // 初始化value
  useEffect(() => {
    if (action && action.link?.url) {
      if (!isEmpty(action.link?.urlParams)) {
        let newUrl = url;
        // 校验链接中的维度名称是否修改，如果修改，则替换
        dimensions
          .filter((d) =>
            action.link?.urlParams?.find((p) => p.dimensionId === d.dsColumnId)
          )
          .forEach((d) => {
            const urlParam = action.link?.urlParams?.find(
              (p) => p.dimensionId === d.dsColumnId
            );
            const query = queries.find((q) => q.id === d.queryId);
            const dsCol = getDsColByDsColumnId(query, d.dsColumnId);

            if (dsCol && urlParam) {
              if (
                dsCol.name !== urlParam.label &&
                dsCol.name + "ID" !== urlParam.label
              ) {
                if (urlParam.label.endsWith("ID")) {
                  newUrl = url.replaceAll(
                    `{{${urlParam.label}}}`,
                    dsCol.name + "ID"
                  );
                } else {
                  newUrl = url.replaceAll(`{{${urlParam.label}}}`, dsCol.name);
                }
              }
            }
          });
        setValue(newUrl);
      } else {
        setValue(url);
      }
    }
  }, [!!action, url, dimensions]);

  // 保存url
  const handleSave = () => {
    if (value !== action.link?.url && value) {
      const dimOptions = paramsOptions.filter(
        (o) => !["startTime", "endTime"].includes(o.value)
      );
      const usedDimOptions = dimOptions.filter(
        (o) => value.indexOf(o.label) >= 0
      );
      onUpdateLinkParams({
        url: value,
        urlParams: usedDimOptions.map((o) => {
          const dsColId = head((o.value || "").split("_dimID"));
          return { dimensionId: dsColId, label: o.label };
        }),
      });
    }
  };

  // 添加参数
  const handleAddParam = (insertIndex: number) => {
    let pList = [...urlParams];
    if (insertIndex === -1) {
      pList.push({ key: "", value: "", index: -1 });
    } else {
      pList.splice(insertIndex, 0, {
        key: "",
        value: "",
        index: -1,
      });
    }
    const url = urlPath.paramsListToUrl(pList, value);
    setValue(url);
  };

  return (
    <div onMouseLeave={() => handleSave()} className={styles.container}>
      <LinkInput
        linkUrl={value}
        onAddParam={() => handleAddParam(-1)}
        onUpdateUrl={setValue}
        onSave={handleSave}
        paramsOptions={paramsOptions}
      />
      <When condition={!isEmpty(urlParams)}>
        <UrlParams
          url={value}
          onAddParam={handleAddParam}
          paramsList={urlParams}
          onUpdateUrl={setValue}
          paramsOptions={paramsOptions}
        />
      </When>
    </div>
  );
};

export default UrlInput;
