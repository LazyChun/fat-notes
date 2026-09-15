import React, { ReactNode } from "react";
import { useAppSelector } from "reducers/store";
import { Tip } from "components";
import { DisplayHighLight, DisplayBox } from "../../Common";

interface SimpleInputBoxProps {
  children: ReactNode;
  // 输入框标题
  title?: string;
  // 不展示标题提示
  noTipWhen?: boolean;
}

const SimpleInputBox = (props: SimpleInputBoxProps) => {
  const { children, title, noTipWhen } = props;
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );

  return (
    <DisplayBox>
      <Tip noTipWhen={!!searchValue || noTipWhen} text={title}>
        <DisplayHighLight text={title}>{children}</DisplayHighLight>
      </Tip>
    </DisplayBox>
  );
};

export default SimpleInputBox;
