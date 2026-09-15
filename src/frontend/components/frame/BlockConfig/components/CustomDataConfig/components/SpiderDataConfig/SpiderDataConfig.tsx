import React from "react";
import { FatForm, CronSelector, FatRadioGroup } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input, Radio } from "antd";
import { Case, Switch, When } from "react-if";
import { RequestOptions, SpiderOptions } from "./components";
import styles from "./SpiderDataConfig.less";

const SpiderDataConfig = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const spiderConf = useAppSelector(
    (state) => state.blockEdit.currentBlock.options?.spider
  );
  const handleChange = (key: string, v: string) => {
    dispatch(
      onUpdateEditBlock({ path: "options.spider." + key, value: v })
    );
  };
  return (
    <FatForm>
      <FatForm.Item label={i18n.text("block.spider.cron.title")}>
        <CronSelector
          value={spiderConf?.executeCron}
          onChange={(v) => handleChange("executeCron", v)}
          showTextInput={true}
        />
      </FatForm.Item>
      <FatForm.Item label={i18n.text("block.spider.type.title")}>
        <FatRadioGroup
          value={spiderConf?.type}
          onChange={(e) => handleChange("type", e.target.value)}
          className={styles.radioGroup}
        >
          <Radio.Button value={"request"}>
            {i18n.text("block.spider.type.request")}
          </Radio.Button>
          <Radio.Button value={"spider"}>
            {i18n.text("block.spider.type.spider")}
          </Radio.Button>
        </FatRadioGroup>
      </FatForm.Item>
      <FatForm.Item label={i18n.text("block.spider.url.title")}>
        <Input
          value={spiderConf?.url}
          placeholder={i18n.text(
            "block.spider.url.title.placeholder." + spiderConf.type
          )}
          onChange={(e) => handleChange("url", e.target.value)}
        />
      </FatForm.Item>
      <When condition={!!spiderConf}>
        <Switch>
          <Case condition={spiderConf?.type === "request"}>
            <RequestOptions spiderConf={spiderConf} onChange={handleChange} />
          </Case>
          <Case condition={spiderConf?.type === "spider"}>
            <SpiderOptions spiderConf={spiderConf} onChange={handleChange} />
          </Case>
        </Switch>
      </When>
    </FatForm>
  );
};

export default SpiderDataConfig;
