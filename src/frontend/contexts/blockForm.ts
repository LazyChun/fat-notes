/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:57:16
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:57:16
 */
import { createContext } from "react";
import { FormInstance } from "antd";
interface BlockFormContextType {
  form: FormInstance;
}

export const BlockFormContext = createContext<BlockFormContextType>({
  form: undefined,
});
