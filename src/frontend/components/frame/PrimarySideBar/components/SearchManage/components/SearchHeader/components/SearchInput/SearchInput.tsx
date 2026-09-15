import React from "react";
import { useDispatch, useSelector } from "react-redux";
import { Input, Button, Tooltip, Space } from "antd";
import { CaseSensitive, WholeWord, Regex } from "lucide-react";
import { AppDispatch, RootState } from "reducers/store";
import {
  setKeyword,
  setMatchCase,
  setMatchWholeWord,
  setUseRegex,
  fetchContentSearch,
  clearResults,
} from "reducers/search/contentSearchSlice";

const SearchInput = () => {
  const dispatch = useDispatch<AppDispatch>();
  const { keyword, matchCase, matchWholeWord, useRegex } = useSelector(
    (state: RootState) => state.contentSearch,
  );

  const handleSearch = () => {
    dispatch(fetchContentSearch());
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      handleSearch();
    }
  };

  const suffix = (
    <Space size={2}>
      <Tooltip title="Match Case">
        <Button
          type={matchCase ? "primary" : "text"}
          size="small"
          icon={<CaseSensitive size={14} />}
          onClick={() => dispatch(setMatchCase(!matchCase))}
          className="flex items-center justify-center"
          style={{ width: 24, height: 24, padding: 0 }}
        />
      </Tooltip>
      <Tooltip title="Match Whole Word">
        <Button
          type={matchWholeWord ? "primary" : "text"}
          size="small"
          icon={<WholeWord size={14} />}
          onClick={() => dispatch(setMatchWholeWord(!matchWholeWord))}
          className="flex items-center justify-center"
          style={{ width: 24, height: 24, padding: 0 }}
        />
      </Tooltip>
      <Tooltip title="Use Regular Expression">
        <Button
          type={useRegex ? "primary" : "text"}
          size="small"
          icon={<Regex size={14} />}
          onClick={() => dispatch(setUseRegex(!useRegex))}
          className="flex items-center justify-center"
          style={{ width: 24, height: 24, padding: 0 }}
        />
      </Tooltip>
    </Space>
  );

  return (
    <Input
      placeholder="Search contents..."
      value={keyword}
      onChange={(e) => {
        const value = e.target.value;
        dispatch(setKeyword(value));
        if (!value) {
          dispatch(clearResults());
        }
      }}
      onKeyDown={handleKeyDown}
      suffix={suffix}
    />
  );
};

export default SearchInput;
