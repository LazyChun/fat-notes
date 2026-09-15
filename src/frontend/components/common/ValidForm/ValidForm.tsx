/*
 * @Author: lazychun
 * @Date: 2026-09-15 11:50:55
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 11:50:55
 */
import React, {
  ReactNode,
  Reducer,
  useEffect,
  useMemo,
  useReducer,
} from "react";
import { ValidFormContext } from "contexts";
import { useSafeState } from "ahooks";
import { get, isEmpty, keysIn, omit } from "lodash";
import { Rule } from "antd/lib/form";

interface FieldValid {
  validKey: string;
  rules: Rule[];
}

interface ValidsMap {
  [validKey: string]: Rule[];
}

// 定义 Action 类型
type ValidsMapAction = {
  type: "SET_VALID_RULES" | "REMOVE_VALID" | "REMOVE_ALL_VALIDS";
  validKey: string;
  rules?: Rule[];
};

// 定义 reducer 函数
const validsMapReducer: Reducer<ValidsMap, ValidsMapAction> = (
  state,
  action,
) => {
  switch (action.type) {
    case "SET_VALID_RULES":
      return { ...state, [action.validKey]: action?.rules || [] };
    case "REMOVE_VALID":
      return omit(state, [action.validKey]);
    case "REMOVE_ALL_VALIDS":
      return {};
    default:
      return state;
  }
};

// 错误map
interface ValidsErrorsMap {
  [validKey: string]: string[];
}

type ValidsErrorsMapAction = {
  type: "SET_VALID_ERRORS" | "CLEAR_ALL_ERRORS" | "CLEAR_ERRORS";
  validKey: string;
  errors?: string[];
};

// 定义 reducer 函数
const validsErrorsMapReducer: Reducer<
  ValidsErrorsMap,
  ValidsErrorsMapAction
> = (state, action) => {
  switch (action.type) {
    case "SET_VALID_ERRORS":
      return { ...state, [action.validKey]: action?.errors };
    case "CLEAR_ALL_ERRORS":
      return {};
    case "CLEAR_ERRORS":
      return omit({ ...state }, [action.validKey]);
    default:
      return state;
  }
};

interface ValidFormProps {
  formData?: object;
  children: ReactNode;
  valids?: FieldValid[];
}

// 校验form
const ValidForm = (props: ValidFormProps) => {
  const { children, formData, valids } = props;
  const [formFields, setFormFields] = useSafeState<object>({});
  const [validsMap, dispatch] = useReducer(validsMapReducer, {});
  // 错误校验map
  const [validsErrorsMap, dispatchValidsErrors] = useReducer(
    validsErrorsMapReducer,
    {},
  );

  const validSessionKey = useMemo(() => {
    return "validFormFields" + Math.random();
  }, []);

  const hanldeSetErrors = (validKey: string, errors?: string[]) => {
    dispatchValidsErrors({ type: "SET_VALID_ERRORS", validKey, errors });
  };

  const handleClearAllErrors = () => {
    dispatchValidsErrors({ type: "CLEAR_ALL_ERRORS", validKey: "" });
  };

  const hanldeClearErrors = (validKey: string) => {
    dispatchValidsErrors({ type: "CLEAR_ERRORS", validKey });
  };

  useEffect(() => {
    if (formData) {
      // #region debug-point B:validform-effect
      const __t0 = performance.now();
      // #endregion
      setFormFields({ ...formData });
      sessionStorage.setItem(validSessionKey, JSON.stringify({ ...formData }));
      // #region debug-point B:validform-effect
      fetch("http://127.0.0.1:7777/event", {
        method: "POST",
        body: JSON.stringify({
          sessionId: "edit-drawer-lag",
          runId: "pre-fix",
          hypothesisId: "B",
          location: "ValidForm.tsx:formData-effect",
          msg: "[DEBUG] ValidForm sync formData",
          data: {
            durMs: Math.round((performance.now() - __t0) * 100) / 100,
            size: JSON.stringify(formData).length,
          },
          ts: Date.now(),
        }),
      }).catch(() => {});
      // #endregion
    }
  }, [JSON.stringify(formData)]);

  useEffect(() => {
    return () => {
      sessionStorage.removeItem(validSessionKey);
    };
  }, []);
  const handleDeleteAllValids = () => {
    dispatch({ type: "REMOVE_ALL_VALIDS", validKey: "" });
  };

  const handleDeleteValid = (validKey: string) => {
    dispatch({ type: "REMOVE_VALID", validKey });
  };

  const handleAddValid = (validKey: string, rules: Rule[]) => {
    dispatch({ type: "SET_VALID_RULES", validKey, rules });
  };

  useEffect(() => {
    if (valids) {
      valids.find((v) => {
        handleAddValid(v.validKey, v.rules);
      });
    }
  }, [JSON.stringify(valids)]);

  // 校验
  const hanldeValid = async (validKeys?: string[]) => {
    const allValidKeys = keysIn(validsMap);
    const vKeys = isEmpty(validKeys) ? allValidKeys : validKeys;
    const formFields = JSON.parse(sessionStorage.getItem(validSessionKey));
    const promises = vKeys.map((vKey) => {
      return new Promise<{ validKey: string; errors?: string[] }>(
        (resolve, reject) => {
          const validRules: Rule[] = validsMap[vKey] || [];
          let errors: string[] = [];
          validRules.forEach((rule) => {
            //@ts-ignore
            if (rule.required && !get(formFields, vKey)) {
              //@ts-ignore
              errors.push(rule.message);
            }
            //@ts-ignore
            if (rule.validator) {
              try {
                //@ts-ignore
                rule
                  //@ts-ignore
                  .validator(rule, get(formFields, vKey))
                  .then()
                  //@ts-ignore
                  .catch((error) => {
                    errors.push(error);
                  });
              } catch (e) {
                console.log("error============>>>>>kk", e);
              }
            }
          });
          return resolve({ validKey: vKey, errors });
        },
      );
    });
    const results = await Promise.all(promises);
    if (results.find((r) => !isEmpty(r.errors))) {
      results.forEach((r) => {
        if (!isEmpty(r.errors)) {
          hanldeSetErrors(r.validKey, r.errors);
        } else {
          hanldeClearErrors(r.validKey);
        }
      });
      return false;
    } else {
      handleClearAllErrors();
      return true;
    }
  };

  // 校验排序选项
  const hanldeValidWithout = (valideKeys: string[]) => {
    const allValidKeys = keysIn(formFields);
    const vKeys = allValidKeys.filter((key) => !valideKeys.includes(key));
    return hanldeValid(vKeys);
  };

  // 验证错误信息
  const getValidErrors = (...validKey: string[]) => {
    let errors: string[] = [];
    validKey.forEach((vKey) => {
      const errorList = validsErrorsMap[vKey];
      if (!isEmpty(errorList)) {
        errors = errors.concat(errorList);
      }
    });
    return errors;
  };
  return (
    <ValidFormContext.Provider
      value={{
        formFields,
        setFormFields,
        validsMap,
        onRemoveAllValids: handleDeleteAllValids,
        onRemoveValid: handleDeleteValid,
        onAddValid: handleAddValid,
        onValid: hanldeValid,
        onValidWithout: hanldeValidWithout,
        onValidErrors: getValidErrors,
      }}
    >
      {children}
    </ValidFormContext.Provider>
  );
};

export default ValidForm;
