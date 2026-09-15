import React from "react";
import classNames from "classnames";
import styles from "./FunctionPanelDisplay.less";
import {
  DisplayCollapse,
  PanelDisplay,
  BlockName,
  AiMarksDisplay,
} from "../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { get } from "lodash";
import LogoField from "./components/LogoField/LogoField";

const FunctionPanelDisplay = () => {
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlock = useAppSelector(
    (state) => state.blockEdit.currentBlock,
  );

  const logoPath = get(currentBlock, "options.logoPath");

  const handleChangeLogoPath = (nextLogoPath: string | undefined) => {
    dispatch(
      onUpdateEditBlock({
        options: {
          ...currentBlock.options,
          logoPath: nextLogoPath,
        },
      }),
    );
  };

  return (
    <div className={classNames(styles.container)}>
      <DisplayCollapse title={i18n.text("block.config.display.style")}>
        <FatForm style={{ marginTop: 16 }}>
          <BlockName required={true} />
          <LogoField
            logoPath={logoPath}
            onChangeLogoPath={handleChangeLogoPath}
          />
        </FatForm>
      </DisplayCollapse>
      <AiMarksDisplay />
      <PanelDisplay />
    </div>
  );
};

export default FunctionPanelDisplay;
