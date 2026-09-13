/*
 * @Author: lazychun
 * @Date: 2026-09-13 22:29:49
 * @Last Modified by: lazychun
 * @Last Modified time: 2026-09-13 23:19:00
 */
import { v4 as uuidv4 } from "uuid";

type Dependency =
  | object
  | number
  | boolean
  | string
  | symbol
  | null
  | undefined
  | Array<Dependency>;

const serializeDep = (dependency: Dependency): string => {
  if (dependency !== null && typeof dependency === "object") {
    try {
      return JSON.stringify(dependency) ?? "";
    } catch {
      return `unserializable:${Math.random()}`;
    }
  }
  return String(dependency);
};

// Build a cache/lookup key by serializing each dependency in order
const toKey = (...dependencies: Dependency[]): string =>
  dependencies.map(serializeDep).join("");

/** Generate a uuid of the given length (default 12, hyphen-stripped then sliced) */
function uuid(len: number = 12): string {
  // Concatenate enough v4 hex, then slice to the target length
  const hexChunks: string[] = [];
  while (hexChunks.join("").length < len) {
    hexChunks.push(uuidv4().replace(/-/g, ""));
  }
  return hexChunks.join("").slice(0, len);
}

/** Whether the id is the "new" placeholder */
function isNewId(id: string) {
  return id === "new";
}

/** Placeholder id for a new record */
function newId() {
  return "new";
}

export default { toKey, isNewId, uuid, newId };
