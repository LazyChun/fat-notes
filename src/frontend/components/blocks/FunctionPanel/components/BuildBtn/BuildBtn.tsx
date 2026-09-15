import React, { useCallback, useState } from "react";
import { Button, message } from "antd";
import { FormattedMessage } from "react-intl";
import { useI18n } from "hooks";
import styles from "./BuildBtn.less";

interface BuildBtnProps {
  item: Block.Item;
}

const BuildBtn: React.FC<BuildBtnProps> = (props) => {
  const { item } = props;
  const [loading, setLoading] = useState(false);
  const i18n = useI18n();

  const handleBuild = useCallback(async () => {
    if (loading) return;
    setLoading(true);
    try {
      const funcName = (
        item.title ||
        item.defaultTitle ||
        `func_${item.id}`
      ).trim();
      const resp = await $.post<{
        funcId: string;
        funcName: string;
        boardId: string;
        bookId: string;
        funcsIndexPath: string;
        funcFolder: string;
        boardPath: string;
        logoPath: string | null;
      }>("app/func/buildFunc", {
        funcId: item.id,
        funcName,
        boardId: item.boardId,
      });
      if (resp.isOk) {
        message.success(
          resp.message || i18n.text("block.functionPanel.build.success"),
        );
      } else {
        message.error(
          resp.message || i18n.text("block.functionPanel.build.fail"),
        );
      }
    } catch {
      message.error(i18n.text("block.functionPanel.build.networkError"));
    } finally {
      setLoading(false);
    }
  }, [i18n, item.boardId, item.defaultTitle, item.id, item.title, loading]);

  return (
    <div className={styles.buildBtnWrap}>
      <Button type="primary" loading={loading} onClick={handleBuild}>
        <FormattedMessage
          id="block.functionPanel.build"
          defaultMessage="构建"
        />
      </Button>
    </div>
  );
};

export default BuildBtn;
