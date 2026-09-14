/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:54:52
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-14 18:05:31
 */
import { text as txt } from "utils";
import { get as lGet, set as lSet } from "lodash";
type StoreValue = string | number | undefined | null | object | boolean;

class LocalStorage {
  key: string;
  get<T>(pKey: string, defaultValue?: StoreValue) {
    const text = localStorage.getItem(this.key);
    const values = txt.toJson(text);
    const value = lGet(values, pKey);
    if (value) {
      return value as T;
    } else if (defaultValue) {
      return defaultValue as T;
    } else {
      return value as T;
    }
  }

  set(pKey: string, value: StoreValue) {
    const text = localStorage.getItem(this.key);
    let values = txt.toJson(text);
    lSet(values, pKey, value);
    const newText = JSON.stringify(values);
    localStorage.setItem(this.key, newText);
  }
  constructor(key: string) {
    this.key = key;
  }
}

class SessionStorage {
  key: string;
  get<T>(pKey: string, defaultValue?: StoreValue) {
    const text = sessionStorage.getItem(this.key);
    const values = txt.toJson(text);
    const value = lGet(values, pKey);
    if (value) {
      return value as T;
    } else if (defaultValue) {
      return defaultValue as T;
    } else {
      return value;
    }
  }

  set(pKey: string, value: StoreValue) {
    const text = sessionStorage.getItem(this.key);
    let values = txt.toJson(text);
    lSet(values, pKey, value);
    const newText = JSON.stringify(values);
    sessionStorage.setItem(this.key, newText);
  }
  constructor(key: string) {
    this.key = key;
  }
}

const createLocal = (key: string) => {
  const local = new LocalStorage(key);
  return local;
};

const createSession = (key: string) => {
  const session = new SessionStorage(key);
  return session;
};

export default { createLocal, createSession };
