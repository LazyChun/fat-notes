/*
 * @Author: lazychun
 * @Date: 2026-09-14 16:45:54
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 16:45:54
 */
import { createContext } from "react";

interface MsgContextType {
  // 发送即时消息
  onSendMsg: (message: string) => void;
  clientId: string;
}

export const MsgContext = createContext<MsgContextType>({
  onSendMsg: () => {},
  clientId: "",
});
