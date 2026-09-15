import React, { useMemo } from "react";
import classNames from "classnames";
import styles from "./Form.less";
import { Form as AntdForm } from "antd";
import { BlockFrame, BlocksBox } from "../";
import { onUpdateBlock } from "reducers/board/boardSlice";
import { useAppDispatch } from "reducers/store";
import { BlockFormContext } from "contexts";
import { board as boardUtils } from "utils";
import { BlockType } from "enums";
import { FatForm } from "components";

interface FormProps {
  item: Block.Item;
  inConfig?: boolean;
}

const Form = (props: FormProps) => {
  const { item, inConfig } = props;
  const dispatch = useAppDispatch();
  const [form] = FatForm.useForm();

  const formConf = item.options?.form;
  const wBox = formConf?.box || { id: item.id, blocks: [] };

  const handleUpdateWBox = (wBox: BlockOptions.ItemsBox) => {
    const newItem: Block.Item = {
      ...item,
      options: {
        ...item?.options,
        form: { ...item?.options?.form, box: wBox },
      },
    };
    dispatch(onUpdateBlock(newItem));
  };

  const canAcceptType = useMemo(() => {
    const typeItems = boardUtils.getBlockTypes();
    return (type: string) => {
      if (type === BlockType.form) return false;
      const hit = typeItems.find((it) => it.type === type);
      return hit?.category === "form";
    };
  }, []);

  return (
    <BlockFrame item={item} inConfig={inConfig}>
      <BlockFormContext.Provider value={{ form }}>
        <div className={classNames(styles.container)}>
          {formConf?.labelAlign === "left" ? (
            <FatForm form={form} style={{ height: "100%" }}>
              <div className={styles.body}>
                <BlocksBox
                  cols={item.layout?.w || 24}
                  boardId={item.boardId}
                  blockId={item.id}
                  wBox={wBox}
                  onUpdateWBox={handleUpdateWBox}
                  canDropType={canAcceptType}
                  canDropExistingWidget={(w) => canAcceptType(w.type)}
                />
              </div>
            </FatForm>
          ) : (
            <AntdForm labelAlign={"right"}>
              <div className={styles.body}>
                <BlocksBox
                  cols={item.layout?.w || 24}
                  boardId={item.boardId}
                  blockId={item.id}
                  wBox={wBox}
                  onUpdateWBox={handleUpdateWBox}
                  canDropType={canAcceptType}
                  canDropExistingWidget={(w) => canAcceptType(w.type)}
                />
              </div>
            </AntdForm>
          )}
        </div>
      </BlockFormContext.Provider>
    </BlockFrame>
  );
};

export default Form;
