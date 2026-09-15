import React from "react";
import classNames from "classnames";
import styles from "./Refresh.less";
import { IconButton, Icon } from "components";
import { IconType } from "enums";

interface RefreshProps {
  onRefresh: () => void;
}

const Refresh = (props: RefreshProps) => {
  const { onRefresh } = props;
  return (
    <IconButton
      onClick={() => {
        onRefresh();
      }}
      type={"border"}
    >
      <Icon size={20} type={IconType.SYNC} />
    </IconButton>
  );
};

export default Refresh;
