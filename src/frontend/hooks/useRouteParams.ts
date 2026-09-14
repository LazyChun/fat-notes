/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:14:28
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:14:28
 */
import { useCallback } from "react";
import { useAppDispatch, useAppSelector } from "../reducers/store";
import { clearRouteParams } from "../reducers/router/routerSlice";

const useRouteParams = (targetId: string) => {
  const dispatch = useAppDispatch();
  const params = useAppSelector(
    (state) => state.router?.routeParams?.[targetId],
  );

  const clearParams = useCallback(() => {
    dispatch(clearRouteParams(targetId));
  }, [dispatch, targetId]);

  return { params, clearParams };
};

export default useRouteParams;
