import React from "react";
import { Icon } from "components";
import { IconType } from "enums";
import { Switch, Case } from "react-if";

interface DbIconProps {
  size?: number;
  dbType?: string;
}

const DbIcon = (props: DbIconProps) => {
  const { size, dbType } = props;
  return (
    <Switch>
      <Case condition={dbType === "fatsql"}>
        <Icon type={IconType.SQLITE} size={size} />
      </Case>
      <Case condition={dbType === "mysql"}>
        <Icon type={IconType.MY_SQL} size={size} />
      </Case>
      <Case condition={dbType === "mariadb"}>
        <Icon type={IconType.MARIA_DB} size={size} />
      </Case>
      <Case condition={dbType === "postgresql"}>
        <Icon type={IconType.POSTGRE_SQL} size={size} />
      </Case>
      <Case condition={dbType === "timescaledb"}>
        <Icon type={IconType.TIMESCALE_DB} size={size} />
      </Case>
    </Switch>
  );
};

export default DbIcon;
