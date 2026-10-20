/*
 * @Author: zhangchun
 * @Date: 2026-09-16 00:29:56
 * @Last Modified by:   zhangchun
 * @Last Modified time: 2026-09-16 00:29:56
 */

import React from "react";
import { UnitsModal, BlockModal, AboutModal, BookManageDrawer } from "components";

/**
 * 挂载与布局无关、需常驻的全局弹窗 - AgentCode
 */
const GlobalModals: React.FC = () => {
  return (
    <>
      <UnitsModal />
      <BlockModal />
      <AboutModal />
      <BookManageDrawer />
    </>
  );
};

export default GlobalModals;
