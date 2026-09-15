type StoreValue = unknown;

interface LocalForageLike {
  getItem: (key: string) => Promise<StoreValue>;
  setItem: (key: string, value: StoreValue) => Promise<StoreValue>;
  removeItem: (key: string) => Promise<void>;
  clear: () => Promise<void>;
  key: (index: number) => Promise<string | null>;
  keys: () => Promise<string[]>;
  iterate: <T = StoreValue, U = unknown>(
    iteratee: (value: T, key: string, iterationNumber: number) => U
  ) => Promise<U>;
  length: () => Promise<number>;
}

const serialize = (value: StoreValue): string => {
  return JSON.stringify(value);
};

const deserialize = (value: string | null): StoreValue => {
  if (value === null) {
    return null;
  }

  try {
    return JSON.parse(value);
  } catch {
    return value;
  }
};

const createStorage = (name?: string): LocalForageLike => {
  const prefix = name ? `lf:${name}:` : "lf:";
  const makeKey = (key: string) => `${prefix}${key}`;
  const matchedKeys = () =>
    Object.keys(window.localStorage).filter((key) => key.startsWith(prefix));

  return {
    getItem: async (key: string) => {
      return deserialize(window.localStorage.getItem(makeKey(key)));
    },
    setItem: async (key: string, value: StoreValue) => {
      window.localStorage.setItem(makeKey(key), serialize(value));
      return value;
    },
    removeItem: async (key: string) => {
      window.localStorage.removeItem(makeKey(key));
    },
    clear: async () => {
      matchedKeys().forEach((key) => window.localStorage.removeItem(key));
    },
    keys: async () => {
      return matchedKeys().map((key) => key.slice(prefix.length));
    },
    key: async (index: number) => {
      const keys = matchedKeys();
      const storageKey = keys[index];
      return storageKey ? storageKey.slice(prefix.length) : null;
    },
    iterate: async <T = StoreValue, U = unknown>(
      iteratee: (value: T, key: string, iterationNumber: number) => U
    ) => {
      const keys = matchedKeys();
      let result: U | undefined;

      for (let i = 0; i < keys.length; i += 1) {
        const storageKey = keys[i];
        const rawValue = window.localStorage.getItem(storageKey);
        const current = iteratee(
          deserialize(rawValue) as T,
          storageKey.slice(prefix.length),
          i + 1
        );

        if (current !== undefined) {
          result = current;
          break;
        }
      }

      return result as U;
    },
    length: async () => {
      return matchedKeys().length;
    },
  };
};

const localforage = {
  createInstance: (config?: { name?: string }): LocalForageLike => {
    return createStorage(config?.name);
  },
  ...createStorage(),
};

export default localforage;
