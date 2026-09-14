namespace LocalPkgs {
  export interface LocalPkg {
    name: string;
    description: string;
    version: string;
    install_cmd: string;
    min_version: string;
    max_version: string;
    package_type: string;
    current_version: string | null;
    status: "installed" | "missing" | "outdated" | "incompatible";
  }

  export interface CheckEnvResp {
    version: string;
  }

  export interface InstallResp {
    output: string;
  }
}
