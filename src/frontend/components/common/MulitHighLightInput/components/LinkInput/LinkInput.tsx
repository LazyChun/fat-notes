import React, { useEffect } from "react";
import styles from "./LinkInput.less";
import { Button, Modal, Input, Switch, Space } from "antd";
import { useI18n } from "hooks";
import { HighLightText } from "components";
import { useSafeState } from "ahooks";
import { FatForm } from "components";

const FormItem = FatForm.Item;
interface LinkInputProps {
  item: UI.HighLightText;
  searchText?: string;
  searchColor?: string;
  searchClass?: string;
  onUpdate: (item: UI.HighLightText) => void;
}

// 链接输入
const LinkInput = (props: LinkInputProps) => {
  const { item, searchColor, searchText, searchClass, onUpdate } = props;
  const i18n = useI18n();
  const [visible, setVisible] = useSafeState(false);
  const [form] = FatForm.useForm();
  const handleUpdate = (values: {
    link: string;
    linkTitle: string;
    linkNewPage: boolean;
  }) => {
    console.log("values====>>>>AGGGGG", values);
    onUpdate({ ...item, ...values });
    setVisible(false);
  };

  useEffect(() => {
    if (visible) {
      form.setFieldsValue({
        link: item.link,
        linkTitle: item.linkTitle,
        linkNewPage: !!item.linkNewPage,
      });
    } else {
      form.resetFields();
    }
  }, [visible, $.toKey(item)]);

  return (
    <>
      <Button
        className={styles.linkButton}
        type={"link"}
        onClick={() => setVisible(true)}
      >
        <HighLightText
          searchText={searchText}
          highLightColor={searchColor}
          highLightClass={searchClass}
        >
          {item.link
            ? i18n.text("common.mulitHighLightInput.editLink")
            : i18n.text("common.mulitHighLightInput.addLink")}
        </HighLightText>
      </Button>
      <Modal
        open={visible}
        closable={true}
        cancelText={i18n.text("common.mulitHighLightInput.modal.remove")}
        onCancel={() => {
          setVisible(false);
        }}
        title={i18n.text("common.mulitHighLightInput.modal.title")}
        forceRender={true}
        footer={
          <Space>
            <Button
              onClick={() => {
                onUpdate({
                  ...item,
                  link: "",
                  linkTitle: "",
                  linkNewPage: false,
                });
                setVisible(false);
              }}
            >
              {i18n.text("common.mulitHighLightInput.modal.remove")}
            </Button>
            <Button onClick={() => form.submit()} type={"primary"}>
              {i18n.text("common.ok")}
            </Button>
          </Space>
        }
      >
        <FatForm form={form} onFinish={(values) => handleUpdate(values)}>
          <FormItem
            required={true}
            colon={false}
            name={"link"}
            rules={[
              { required: true, message: i18n.text("common.error.url.empty") },
            ]}
            label={i18n.text("common.mulitHighLightInput.modal.url")}
          >
            <Input
              type={"url"}
              placeholder={i18n.text(
                "common.mulitHighLightInput.modal.url.placeholder"
              )}
            ></Input>
          </FormItem>
          <FormItem
            name={"linkTitle"}
            colon={false}
            label={i18n.text("common.mulitHighLightInput.modal.urlTitle")}
          >
            <Input
              placeholder={i18n.text(
                "common.mulitHighLightInput.modal.urlTitle.placeholder"
              )}
            />
          </FormItem>
          <FormItem
            colon={false}
            valuePropName="checked"
            name={"linkNewPage"}
            label={i18n.text("common.mulitHighLightInput.modal.newPage")}
          >
            <Switch />
          </FormItem>
        </FatForm>
      </Modal>
    </>
  );
};

export default LinkInput;
