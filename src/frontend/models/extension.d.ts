/*
 * @Author: lazychun
 * @Date: 2026-09-14 17:30:21
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-14 17:30:21
 */
namespace Extension {
  export interface Item {
    // id (版本的id)
    id: string;
    // 扩展名称 （不能有逗号）
    name: string;
    // 扩展创建者id
    creatorId: string;
    // 扩展状态
    status: "archived" | "published" | string;
    // 扩展描述
    description?: string;
    // 扩展短描述
    short_desc?: string;
    // 扩展类型
    type: "app" | "flow" | "func" | "skill" | "theme" | string;
    // 更新时间
    updatedAt: string;
    // 自定义标签
    custom_tags: System.Tag[];
  }

  export interface Version {
    id: string;
    extension_id?: string;
    version?: string;
    status?: string;
    reject_reason?: string;
    release_notes?: string;
    changelog?: string;
    min_version?: string;
    max_version?: string;
    platform?: string;
    architecture?: string;
    dependencies?: string | null;
    permissions?: string | null;
    release_type?: "major" | "minor" | "patch" | "pre" | string;
    extension?: Item;
  }
}
