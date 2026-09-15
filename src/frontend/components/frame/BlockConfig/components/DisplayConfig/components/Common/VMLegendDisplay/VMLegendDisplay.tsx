import React from "react";
import { DisplayCollapse } from "../../Common";
import { useI18n } from "hooks";
import { FatForm } from "components";
import { VMLegendPosition } from "./components";

interface VMLegendDisplayProps {}

const VMLegendDisplay = (props: VMLegendDisplayProps) => {
  const i18n = useI18n();
  return (
    <DisplayCollapse
      title={i18n.text("block.config.legend.title")}
      defaultExpand={false}
    >
      <FatForm>
        <VMLegendPosition />
      </FatForm>
    </DisplayCollapse>
  );
};

export default VMLegendDisplay;
