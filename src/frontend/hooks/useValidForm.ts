import { useContext, useEffect } from "react";
import { ValidFormContext } from "contexts";
import { Rule } from "antd/es/form";

interface FieldValid {
  validKey: string;
  rules: Rule[];
}

interface UseValidFormProps {
  formData?: object;
  valids?: FieldValid[];
}

// 验证分离式表单
const useValidForm = (props?: UseValidFormProps) => {
  const { formData, valids = [] } = props || {};
  const {
    setFormFields,
    onAddValid,
    onRemoveValid,
    onValidErrors,
    onRemoveAllValids,
    onValid,
    onValidWithout,
  } = useContext(ValidFormContext);

  useEffect(() => {
    if (formData) {
      setFormFields(formData);
    }
  }, [JSON.stringify(formData)]);

  // 设置formData
  const onSetFormData = (fData: object) => {
    setFormFields(fData);
  };

  useEffect(() => {
    if (valids) {
      valids.find((v) => {
        onAddValid(v.validKey, v.rules);
      });
    }
  }, [JSON.stringify(valids)]);

  useEffect(() => {
    return () => valids.forEach((v) => onRemoveValid(v.validKey));
  }, []);

  //异步校验
  const onAsyncValid = (validKeys?: string[]) => {
    const timer = setTimeout(() => {
      onValid(validKeys);
      clearTimeout(timer);
    }, 0);
  };

  return {
    onSetFormData,
    onRemoveValid,
    onAddValid,
    onRemoveAllValids,
    vErrors: onValidErrors,
    onValid,
    onValidWithout,
    onAsyncValid,
  };
};

export default useValidForm;
