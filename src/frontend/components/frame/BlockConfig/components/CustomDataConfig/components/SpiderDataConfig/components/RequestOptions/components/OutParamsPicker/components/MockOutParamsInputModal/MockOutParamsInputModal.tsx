import React, { ReactNode, useEffect } from "react";
import { useI18n } from "hooks";
import { Modal } from "antd";
import { useSafeState } from "ahooks";
import { FatJsonEditor } from "components";
import styles from "./MockOutParamsINputModal.less";
import { cloneDeep } from "lodash";

interface MockOutParamsInputModalProps {
  children: ReactNode;
  spiderConf: BlockOptions.Spider;
  onChange: (key: string, value: string | object) => void;
}

const MockOutParamsInputModal = (props: MockOutParamsInputModalProps) => {
  const { children, spiderConf, onChange } = props;
  const i18n = useI18n();
  const [visible, setVisible] = useSafeState(false);
  const [jsonData, setJsonData] = useSafeState<object>({});
  useEffect(() => {
    if (spiderConf.mockResp && visible) {
      setJsonData(cloneDeep(spiderConf.mockResp));
    }
  }, [spiderConf, visible]);
  const handleClose = () => {
    setVisible(false);
    setJsonData({});
  };
  const handleOk = () => {
    onChange("mockResp", jsonData);
    handleClose();
  };
  return (
    <>
      <span onClick={() => setVisible(true)}>{children}</span>
      <Modal
        title={i18n.text("block.spider.query.mockData.modal.title")}
        open={visible}
        onCancel={() => handleClose()}
        onOk={() => handleOk()}
      >
        <div className={styles.content}>
          <FatJsonEditor
            className={styles.fatJsonEditor}
            rootName={i18n.text("block.spider.query.outParams.outType.mock")}
            value={jsonData}
            onChange={(newValue) => setJsonData(newValue)}
          />
        </div>
      </Modal>
    </>
  );
};

export default MockOutParamsInputModal;
