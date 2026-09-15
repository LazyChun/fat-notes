import React, { ReactNode, useContext } from "react";
import { Form } from "antd";
import { BlockFormContext } from "contexts";

interface BlockFormProps {
  children: ReactNode;
}

const BlockForm = (props: BlockFormProps) => {
  const { children } = props;
  const { form } = useContext(BlockFormContext);
  return form ? children : <Form style={{ width: "100%" }}>{children}</Form>;
};

export default BlockForm;
