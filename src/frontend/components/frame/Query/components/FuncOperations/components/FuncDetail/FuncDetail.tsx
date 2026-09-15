import React, { useContext } from "react";
import styles from "./FuncDetail.less";
import { Switch, Case } from "react-if";
import classNames from "classnames";
import { useSortable } from "@dnd-kit/sortable";
import {
  FuncHeader,
  AggregationFunc,
  BinaryFunc,
  InstantFunc,
  RangeFunc,
  TimeFunc,
  TrigonometricFunc,
} from "./components";
import { QueryContext } from "../../../query";

interface FuncDetailProps {
  funcItem: Block.DataFunction;
}

const _FuncDetail = (props: FuncDetailProps) => {
  const { funcItem } = props;
  const { query, updateQuery } = useContext(QueryContext);
  // 更新函数配置
  const hanldeUpdateFunc = (params: Block.DataFunction) => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs.map((f) => {
          if (f.id === params.id) {
            return { ...f, ...params };
          }
          return f;
        }),
      },
    });
  };
  // 删除函数
  const handleRemoveFunc = () => {
    updateQuery({
      ...query,
      dataConfig: {
        ...query.dataConfig,
        funcs: query.dataConfig?.funcs?.filter((f) => f.id !== funcItem.id),
      },
    });
  };
  return (
    <div className={classNames(styles.container)}>
      <FuncHeader
        funcItem={funcItem}
        onUpdateFilter={hanldeUpdateFunc}
        onRemove={handleRemoveFunc}
      />
      <div className={classNames(styles.content)}>
        <Switch>
          <Case condition={funcItem.type === "aggregate"}>
            <AggregationFunc func={funcItem} />
          </Case>
          <Case condition={funcItem.type === "range"}>
            <RangeFunc func={funcItem} />
          </Case>
          <Case condition={funcItem.type === "instant"}>
            <InstantFunc func={funcItem} />
          </Case>
          <Case condition={funcItem.type === "binary"}>
            <BinaryFunc func={funcItem} />
          </Case>
          <Case condition={funcItem.type === "trigonometric"}>
            <TrigonometricFunc />
          </Case>
          <Case condition={funcItem.type === "time"}>
            <TimeFunc />
          </Case>
        </Switch>
      </div>
    </div>
  );
};

export const FuncDetail: React.FC<FuncDetailProps> = ({ funcItem }) => {
  const { setNodeRef, transform, isDragging } = useSortable({
    id: funcItem.id,
  });

  const style = {
    transform: transform
      ? `translate3d(${transform.x}px, ${transform.y}px, 0)`
      : undefined,
    // 添加拖拽时的样式
    zIndex: isDragging ? 999 : "auto",
    opacity: 1,
  };

  return (
    <div ref={setNodeRef} style={style}>
      <_FuncDetail funcItem={funcItem} />
    </div>
  );
};

export default FuncDetail;
