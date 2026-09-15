import React from "react";
import { Input, Button, Tooltip, Space } from "antd";
import { Replace, ReplaceAll } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "reducers/store";
import { setReplaceText } from "reducers/search/contentSearchSlice";

const ReplaceInput = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { replaceText } = useSelector(
    (state: RootState) => state.contentSearch,
  );

  const suffix = (
    <Space size={2}>
      <Tooltip title="Replace">
        <Button
          type="text"
          size="small"
          icon={<Replace size={14} />}
          className="flex items-center justify-center"
          style={{ width: 24, height: 24, padding: 0 }}
        />
      </Tooltip>
      <Tooltip title="Replace All">
        <Button
          type="text"
          size="small"
          icon={<ReplaceAll size={14} />}
          className="flex items-center justify-center"
          style={{ width: 24, height: 24, padding: 0 }}
        />
      </Tooltip>
    </Space>
  );

  return (
    <Input
      placeholder="Replace..."
      value={replaceText}
      onChange={(e) => dispatch(setReplaceText(e.target.value))}
      suffix={suffix}
    />
  );
};

export default ReplaceInput;
