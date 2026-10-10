namespace ExtensionState {
  export interface FuncResponse {
    id: string;
    name?: string;
    funcId?: string;
    slug?: string;
    description?: string;
    icon?: string;
    category?: string;
    status?: string;
    version?: string;
    latest_version_id?: string;
    latestVersionID?: string;
    created_at?: number;
    createdAt?: number;
    updated_at?: number;
    updatedAt?: number;
  }

  export interface FuncVersionResponse {
    id: string;
    func_id?: string;
    funcId?: string;
    version?: string;
    sem_ver?: string;
    semVer?: string;
    status?: string;
    release_notes?: string;
    releaseNotes?: string;
    file_path?: string;
    filePath?: string;
    file_size?: number;
    fileSize?: number;
    file_md5?: string;
    fileMD5?: string;
    mime_type?: string;
    mimeType?: string;
    is_active?: boolean;
    isActive?: boolean;
    upload_status?: string;
    uploadStatus?: string;
    upload_error?: string;
    uploadError?: string;
    upload_paths?: string;
    uploadPaths?: string;
    created_at?: number;
    createdAt?: number;
    updated_at?: number;
    updatedAt?: number;
    published_at?: number;
    publishedAt?: number;
    archived_at?: number;
    archivedAt?: number;
    func?: FuncResponse;
  }

  export interface MyFuncItem {
    funcId: string;
    funcName?: string;
    description?: string;
    tags?: string[];
    boardId?: string;
    bookId?: string;
    panelW?: number;
    panelH?: number;
    createTime?: string;
    lastUpdatedTime?: string;
    icon?: string;
    remoteLatestVersion?: FuncVersionResponse;
  }

  export interface MyWorkFlowItem {
    id: string;
    name?: string;
    description?: string;
    tags?: string[];
    version?: string;
    flowType?: string;
    boardId?: string;
    widgetId?: string;
    widgetType?: string;
  }

  export interface FilterValue {
    searchText: string;
    tags: string[];
  }

  export interface Value {
    activeCatalogKey: string;
    catalogRevision: number;
    collectionsRevision: number;
    myFuncsLoading: boolean;
    myFuncsList: MyFuncItem[];
    myFuncsFilterValue: FilterValue;
    myWorkFlowsLoading: boolean;
    myWorkFlowsList: MyWorkFlowItem[];
    myWorkFlowsFilterValue: FilterValue;
  }
}
