import React, { useEffect, useMemo, useState } from "react";
import { FatForm } from "components";
import { useI18n } from "hooks";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onUpdateEditBlock } from "reducers/block/blockEditSlice";
import { Input } from "antd";
import { DisplayHighLight } from "../";

interface VarNameInputProps {
  baseKey: string;
}

const VAR_NAME_REGEX = /^[A-Za-z_][A-Za-z0-9_]*$/;

const VarNameInput = (props: VarNameInputProps) => {
  const { baseKey } = props;
  const i18n = useI18n();
  const dispatch = useAppDispatch();
  const currentBlockId = useAppSelector(
    (state) => state.blockEdit.currentBlock?.id,
  );
  const varName = useAppSelector((state) => {
    const options = state.blockEdit.currentBlock?.options as unknown as
      | Record<string, unknown>
      | undefined;
    const conf = options?.[baseKey];
    if (!conf || typeof conf !== "object") return undefined;
    if (!("varName" in conf)) return undefined;
    const v = (conf as { varName?: unknown }).varName;
    return typeof v === "string" ? v : undefined;
  });

  const [varNameTouched, setVarNameTouched] = useState(false);

  const defaultVarName = useMemo(() => {
    if (baseKey === "button") return "button";
    if (baseKey === "input") return "inputValue";
    return "";
  }, [baseKey]);

  const placeholderId = useMemo(() => {
    if (baseKey === "button") return "block.button.config.varName.placeholder";
    return "block.input.config.varName.placeholder";
  }, [baseKey]);

  const normalizedVarName = useMemo(() => {
    return String(varName || "").trim();
  }, [varName]);

  const isVarNameValid = useMemo(() => {
    if (!normalizedVarName) return true;
    return VAR_NAME_REGEX.test(normalizedVarName);
  }, [normalizedVarName]);

  const showVarNameError = useMemo(() => {
    return varNameTouched && !!normalizedVarName && !isVarNameValid;
  }, [isVarNameValid, normalizedVarName, varNameTouched]);

  useEffect(() => {
    setVarNameTouched(false);
  }, [currentBlockId]);

  return (
    <FatForm.Item
      label={
        <DisplayHighLight>
          {i18n.text("block.input.config.varName")}
        </DisplayHighLight>
      }
    >
      <div>
        <Input
          allowClear={true}
          value={varName || ""}
          status={showVarNameError ? "error" : undefined}
          placeholder={i18n.text(placeholderId)}
          onChange={(e) => {
            setVarNameTouched(true);
            dispatch(
              onUpdateEditBlock({
                path: `options.${baseKey}.varName`,
                value: e.target.value || undefined,
              }),
            );
          }}
          onBlur={() => {
            setVarNameTouched(true);
            const v = String(varName || "").trim();
            if (!v || (defaultVarName && v === defaultVarName)) {
              dispatch(
                onUpdateEditBlock({
                  path: `options.${baseKey}.varName`,
                  value: undefined,
                }),
              );
              return;
            }
            if (!VAR_NAME_REGEX.test(v)) return;
            dispatch(
              onUpdateEditBlock({
                path: `options.${baseKey}.varName`,
                value: v,
              }),
            );
          }}
        />
        {showVarNameError ? (
          <div style={{ color: "#ff4d4f", marginTop: 4 }}>
            {i18n.text("block.input.config.varName.valid")}
          </div>
        ) : null}
      </div>
    </FatForm.Item>
  );
};

export default VarNameInput;
