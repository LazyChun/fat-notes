namespace SceneState {
  export interface Value {
    // 场景组件id -> 运行时展示的页面boxId
    activePages: {
      [key: string]: string;
    };
  }
}
