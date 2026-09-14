import { MsgContext } from "contexts";
import { useContext, useEffect } from "react";

interface UseMsgProps {}

// 消息hooks
const useMsg = () => {
  const { onSendMsg, clientId } = useContext(MsgContext);
  useEffect(() => {
    onSendMsg(JSON.stringify({ ms: "hello 你好" + clientId }));
  }, []);
};

export default useMsg;
