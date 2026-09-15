import React, { CSSProperties, ReactNode } from "react";
import { SearchBox } from "components";
import { useAppSelector } from "reducers/store";

interface DisplayBoxProps {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
}

// 展示区域
const DisplayBox = (props: DisplayBoxProps) => {
  const { children, className, style } = props;
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );
  return (
    <SearchBox
      searchValue={searchValue}
      className={className}
      searchClass={"blockConfigDisplay"}
      style={style}
    >
      {children}
    </SearchBox>
  );
};

export default DisplayBox;
