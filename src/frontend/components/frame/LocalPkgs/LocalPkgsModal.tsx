import React, { useEffect } from "react";
import FatModal from "../../common/FatModal/FatModal";
import { Button, Alert, Table, Tag } from "antd";
import { useLocalPkgs } from "hooks";
import { useSafeState } from "ahooks";

const LocalPkgsModal = () => {
  const {
    loading,
    pkgs,
    installOutput,
    checkEnv,
    getPackages,
    installPackage,
  } = useLocalPkgs();

  const [visible, setVisible] = useSafeState(false);
  const [step, setStep] = useSafeState<
    "check_env" | "install_env" | "manage_pkgs"
  >("check_env");
  const [showConsole, setShowConsole] = useSafeState(false);

  useEffect(() => {
    // Initial check on mount
    const init = async () => {
      const hasEnv = await checkEnv();
      if (!hasEnv) {
        setStep("install_env");
        setVisible(true);
      } else {
        const packages = await getPackages();
        const missing = packages.some((p) => p.status !== "installed");
        if (missing) {
          setStep("manage_pkgs");
          setVisible(true);
        }
      }
    };
    init();
  }, []);

  const handleInstall = async (pkgName: string) => {
    setShowConsole(true);
    await installPackage(pkgName);
    // Refresh packages after install
    await getPackages();
  };

  const renderContent = () => {
    if (step === "install_env") {
      return (
        <div>
          <Alert
            message="Python Environment Missing"
            description="The application requires Python to run local scripts. Please install Python 3.8+ and ensure it is added to your system PATH."
            type="error"
            showIcon
          />
          <div className="mt-4 flex justify-end">
            <Button
              href="https://www.python.org/downloads/"
              target="_blank"
              type="primary"
            >
              Download Python
            </Button>
            <Button
              className="ml-2"
              onClick={() =>
                checkEnv().then((ok) => ok && setStep("manage_pkgs"))
              }
            >
              I have installed it, Retry
            </Button>
          </div>
        </div>
      );
    }

    if (step === "manage_pkgs") {
      const columns = [
        { title: "Package", dataIndex: "name", key: "name" },
        { title: "Required", dataIndex: "version", key: "version" },
        {
          title: "Current",
          dataIndex: "current_version",
          key: "current_version",
        },
        {
          title: "Status",
          dataIndex: "status",
          key: "status",
          render: (status: string) => {
            let color = "green";
            if (status === "missing") color = "red";
            if (status === "outdated") color = "orange";
            if (status === "incompatible") color = "volcano";
            return <Tag color={color}>{status.toUpperCase()}</Tag>;
          },
        },
        {
          title: "Action",
          key: "action",
          render: (_: any, record: any) => (
            <Button
              size="small"
              type="primary"
              disabled={record.status === "installed"}
              onClick={() => handleInstall(record.name)}
              loading={loading}
            >
              {record.status === "installed" ? "Installed" : "Install"}
            </Button>
          ),
        },
      ];

      return (
        <div>
          <Alert
            message="Local Packages Management"
            description="Manage python dependencies required for local scripts."
            type="info"
            showIcon
            className="mb-4"
          />
          <Table
            dataSource={pkgs}
            columns={columns}
            rowKey="name"
            pagination={false}
            size="small"
          />
          {showConsole && (
            <div className="mt-4 p-2 bg-black text-white font-mono h-40 overflow-auto text-xs whitespace-pre-wrap rounded">
              {installOutput || "Waiting for output..."}
            </div>
          )}
        </div>
      );
    }

    return null;
  };

  return (
    <FatModal
      title="Local Package Environment"
      open={visible}
      onCancel={() => setVisible(false)}
      footer={null}
      width={700}
      maskClosable={false}
    >
      {renderContent()}
    </FatModal>
  );
};

export default LocalPkgsModal;
