import React, { useMemo } from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { UrlInput } from "./components";
import { Switch, Case, Default } from "react-if";

interface LinkTargetSelectorProps {
  onUpdateLink: (
    key: keyof Block.LinkPayload,
    value: string | Block.ActionUrlDimensionParam[]
  ) => void;
  action: Block.Action;
  onUpdateLinkParams: (params: {
    [key: string]: string | Block.ActionUrlDimensionParam[];
  }) => void;
}

// 跳转目标选择器
const LinkTargetSelector = (props: LinkTargetSelectorProps) => {
  const { action, onUpdateLink, onUpdateLinkParams } = props;
  const i18n = useI18n();
  const linkType = action?.link?.type;
  const title = useMemo(() => {
    if (linkType === "url") {
      return i18n.text("action.page.title");
    }
    return i18n.text("action.menu.title");
  }, [linkType]);
  return (
    <FatForm.Item label={title}>
      <Switch>
        <Case condition={linkType === "url"}>
          <UrlInput
            url={action.link?.url}
            action={action}
            onUpdateLinkParams={onUpdateLinkParams}
          />
        </Case>
        <Case condition={linkType === "menu"}></Case>
        <Default>
          <div>--</div>
        </Default>
      </Switch>
    </FatForm.Item>
  );
};

export default LinkTargetSelector;
