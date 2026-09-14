/*
 * @Author: lazychun
 * @Date: 2026-09-15 02:38:23
 * @Last Modified by:   lazychun
 * @Last Modified time: 2026-09-15 02:38:23
 */
import { useSafeState } from "ahooks";
import { requests } from "utils";

type LocalPkgStatus = "installed" | "missing" | "outdated" | "incompatible";

interface LocalPkg {
  name: string;
  description: string;
  version: string;
  install_cmd: string;
  min_version: string;
  max_version: string;
  package_type: string;
  current_version: string | null;
  status: LocalPkgStatus;
}

interface InstallResp {
  output: string;
}

const useLocalPkgs = () => {
  const [loading, setLoading] = useSafeState(false);
  const [envVersion, setEnvVersion] = useSafeState<string>("");
  const [pkgs, setPkgs] = useSafeState<LocalPkg[]>([]);
  const [installOutput, setInstallOutput] = useSafeState<string>("");

  const checkEnv = async () => {
    setLoading(true);
    const res = await requests.get<string>("app/localPkgs/check_env");
    setLoading(false);
    if (res.isOk) {
      setEnvVersion(res.data);
      return true;
    }
    return false;
  };

  const getPackages = async () => {
    setLoading(true);
    const res = await requests.get<LocalPkg[]>("app/localPkgs/packages");
    setLoading(false);
    if (res.isOk) {
      setPkgs(res.data);
      return res.data;
    }
    return [];
  };

  const installPackage = async (pkgName: string) => {
    setLoading(true);
    setInstallOutput((prev) => prev + `Installing ${pkgName}...\n`);
    const res = await requests.post<InstallResp>("app/localPkgs/install", {
      pkg_name: pkgName,
    });
    setLoading(false);
    if (res.isOk) {
      setInstallOutput((prev) => prev + res.data.output + "\nSuccess!\n");
      return true;
    } else {
      setInstallOutput((prev) => prev + "\nFailed: " + res.message + "\n");
      return false;
    }
  };

  const runScript = async (script: string, func: string, args: any[] = []) => {
    setLoading(true);
    const res = await requests.post<any>("app/localPkgs/run_script", {
      script,
      func,
      args,
    });
    setLoading(false);
    return res;
  };

  return {
    loading,
    envVersion,
    pkgs,
    installOutput,
    setInstallOutput,
    checkEnv,
    getPackages,
    installPackage,
    runScript,
  };
};

export default useLocalPkgs;
