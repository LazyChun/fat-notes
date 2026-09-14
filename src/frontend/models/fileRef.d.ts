namespace FileRef {
  export interface FileItem {
    // 唯一id
    id: string;
    // 文件名称
    name: string;
    // 存储文件名 如 2kasdfkajdfadsk.png
    storageName: string;
    // 存储的文件夹 如 img
    storageFolder: string;
    // 引用key 用，号分割  匹配到即可使用 当refKeys为空时，删除相关文件和该引用
    refKeys: string;
    // 文件类型
    fileType: string;
  }

  export interface Img extends FileItem {}
}
