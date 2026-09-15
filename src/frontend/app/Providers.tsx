/*
 * @Author: lazychun
 * @Date: 2026-09-14 02:01:08
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-16 00:22:00
 */
import React from "react";
import { Provider } from "react-redux";
import { store } from "reducers/index";

/**
 * 为应用注入 Redux store 
 *
 */
export function Providers({ children }: { children: React.ReactNode }) {
  return <Provider store={store}>{children}</Provider>;
}
