/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:29:34
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:29:34
 */
import { TooltipContext } from "contexts";
import { useContext } from "react";

const useTooltipFuncs = () => {
  const { onSetPos, onSetHoverData } = useContext(TooltipContext);
  const onHover = (data: any) => {
    onSetHoverData(data);
  };
  const onLeave = () => {
    onSetHoverData(undefined);
  };
  // 鼠标移动
  const onMosueMove = (event: React.MouseEvent) => {
    // 移动时更新浮层位置和选中蜂窝
    const { clientX, clientY, pageX, pageY } = event;
    const x = pageX || clientX;
    const y = pageY || clientY;
    onSetPos(x, y);
  };

  return { onHover, onLeave, onMosueMove };
};

export default useTooltipFuncs;
