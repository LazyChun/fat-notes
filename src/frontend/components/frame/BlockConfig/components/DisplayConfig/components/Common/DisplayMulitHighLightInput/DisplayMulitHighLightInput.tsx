import React from "react";
import { MulitHighLightInput } from "components";
import { useAppSelector } from "reducers/store";

interface DisplayMulitHighLightInputProps {
  items: UI.HighLightText[];
  onChange: (items: UI.HighLightText[]) => void;
}

const DisplayMulitHighLightInput = (props: DisplayMulitHighLightInputProps) => {
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );
  return (
    <MulitHighLightInput
      searchClass={"blockConfigDisplay"}
      searchColor={"#F8D06B"}
      searchText={searchValue}
      {...props}
    />
  );
};

export default DisplayMulitHighLightInput;
