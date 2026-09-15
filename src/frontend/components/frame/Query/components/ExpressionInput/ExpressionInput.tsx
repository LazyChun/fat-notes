import React, { useContext } from "react";
import classNames from "classnames";
import styles from "./ExpressionInput.less";
import {
  MathExpression,
  ConditionsExpression,
  ExpressionType,
} from "./components";
import { Switch, Case } from "react-if";
import { QueryContext } from "../query";

const ExpressionInput = () => {
  const { query } = useContext(QueryContext);
  return (
    <div className={classNames(styles.container)}>
      <ExpressionType query={query} />
      <Switch>
        <Case condition={query.expressionConfig?.type === "math"}>
          <MathExpression query={query} />
        </Case>
        <Case condition={query.expressionConfig?.type === "condition"}>
          <ConditionsExpression query={query} />
        </Case>
      </Switch>
    </div>
  );
};

export default ExpressionInput;
