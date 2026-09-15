import React, { useContext } from "react";
import styles from "./Open.less";
import { Icon } from "components";
import { IconType } from "enums";
import { QueryContext } from "../../../query";
import { If, Else, Then } from "react-if";

const Open = () => {
  const { open, setOpen } = useContext(QueryContext);
  return (
    <div className={styles.container}>
      <If condition={open}>
        <Then>
          <Icon
            onClick={() => setOpen(false)}
            type={IconType.CHEVRON_DOWN}
            button
            size={16}
          />
        </Then>
        <Else>
          <Icon
            onClick={() => setOpen(true)}
            type={IconType.CHEVRON_RIGHT}
            button
            size={16}
          />
        </Else>
      </If>
    </div>
  );
};

export default Open;
