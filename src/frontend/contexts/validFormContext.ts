/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:28:16
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:28:16
 */
import { Rule } from "antd/es/form";
import { createContext } from "react";

interface ValidsMap {
  [validKey: string]: Rule[];
}

export interface ValidFormContextType {
  formFields: object;
  validsMap: ValidsMap;
  onRemoveValid: (validKey: string) => void;
  onRemoveAllValids: () => void;
  setFormFields: (from: object) => void;
  onAddValid: (validKey: string, rules: Rule[]) => void;
  onValid: (validKeys?: string[]) => Promise<boolean>;
  onValidWithout: (validKeys: string[]) => Promise<boolean>;
  onValidErrors: (...validKey: string[]) => string[];
}

export const ValidFormContext = createContext<ValidFormContextType>({
  formFields: {},
  validsMap: {},
  onRemoveValid: () => {},
  onRemoveAllValids: () => {},
  setFormFields: () => {},
  onAddValid: () => {},
  onValid: () => new Promise(() => {}),
  onValidWithout: () => new Promise(() => {}),
  onValidErrors: () => [],
});
