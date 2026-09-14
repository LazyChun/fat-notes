// 手动执行器 hook
// 场景：组件内 state 更新后，回调执行时读取到的 state 仍是旧闭包。
// 方案：维护一个自增计数器驱动 effect，回调始终通过最新闭包执行；
// armed 标记控制首次渲染是否立即执行。

import { DependencyList, useEffect, useRef, useState } from "react";

const useExecute = (
  callback: () => void,
  deps: DependencyList = [],
  executeImmediately = false,
): [() => void] => {
  const [tick, setTick] = useState(0);
  const armedRef = useRef(executeImmediately);

  useEffect(() => {
    if (armedRef.current) {
      callback();
    } else {
      // 首次执行仅完成"上膛"，不触发回调
      armedRef.current = true;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tick, ...deps]);

  const execute = () => {
    setTick((prev) => prev + 1);
  };

  return [execute];
};

export default useExecute;
