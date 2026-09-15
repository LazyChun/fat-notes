import React from "react";
import { HighLightText, Tip } from "components";
import { useAppSelector } from "reducers/store";
import classNames from "classnames";
import styles from "./DisplayHightLight.less";
import { isString } from "lodash";
import { If, Then, Else } from "react-if";

interface DisplayHighLightProps {
  children: string | React.ReactNode;
  className?: string;
  text?: string;
}

// 高亮文本
const DisplayHighLight = (props: DisplayHighLightProps) => {
  const { children, className, text } = props;
  const searchValue = useAppSelector(
    (state) => state.blockEdit.optionsSearchValue
  );

  return isString(children) ? (
    <HighLightText
      highLightClass={"blockConfigDisplay"}
      highLightColor={"#F8D06B"}
      searchText={searchValue}
      className={classNames(styles.container, className)}
    >
      {children}
    </HighLightText>
  ) : (
    <If condition={searchValue}>
      <Then>
        <span>
          <Tip
            placement={"topLeft"}
            text={
              <HighLightText
                highLightClass={"blockConfigDisplay"}
                highLightColor={"#F8D06B"}
                searchText={searchValue}
                className={classNames(styles.container, className)}
              >
                {text}
              </HighLightText>
            }
          >
            {children}
            <span style={{ display: "none" }}>
              <HighLightText
                highLightClass={"blockConfigDisplay"}
                highLightColor={"#F8D06B"}
                searchText={searchValue}
                className={classNames(styles.container, className)}
              >
                {text}
              </HighLightText>
            </span>
          </Tip>
        </span>
      </Then>
      <Else>{children}</Else>
    </If>
  );
};

export default DisplayHighLight;
