namespace Store {
  export interface RootStore {
    frame: FrameState.Value;
    workFrame: WorkFrameState.Value;
    func: FuncState.Value;
    extension: ExtensionState.Value;
    app: AppState.Value;
  }
}
