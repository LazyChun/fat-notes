namespace Asset {
  export interface Category {
    id: string;
    name: string;
    parentId?: string;
    description?: string;
    target_folder: string;
    target_folders?: string[];
    tags?: string[];
  }

  export interface Item {
    guid: string;
    file_path: string;
    file_type: string;
    file_name: string;
    file_size: number;
    created_at: number;
    description?: string;
    tags?: string[];
  }

  export interface Meta {
    version: string;
    assets: Record<string, MetaItem>;
  }

  export interface MetaItem {
    guid: string;
    category_id: string;
    file_size: number;
    file_type: string;
    created_at: number;
    description?: string;
    tags?: string[];
  }
}
