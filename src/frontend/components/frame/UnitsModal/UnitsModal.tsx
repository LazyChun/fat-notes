import React from "react";
import { UnitsForm } from "./components";
import { useAppDispatch, useAppSelector } from "reducers/store";
import { onShowUnits, onSaveUnitLines } from "reducers/frame/unitSlice";
import { Modal } from "antd";
import { useI18n, useValidForm } from "hooks";
import { ValidForm } from "components";
import { useSafeState } from "ahooks";

const _UnitsModal = () => {
  const { showModal, loading, unitLines, searchValue } = useAppSelector(
    (state) => state.unit
  );
  const dispatch = useAppDispatch();
  const i18n = useI18n();
  const [editUnits, setEditUnits] = useSafeState(false);
  const { onValid } = useValidForm();
  const onClose = () => {
    setEditUnits(false);
    dispatch(onShowUnits(false));
  };
  const handleSave = async () => {
    const valid = await onValid();
    if (valid) {
      await dispatch(onSaveUnitLines({ unitLines }));
      onClose();
    }
  };
  return (
    <Modal
      title={i18n.text("common.units.manage")}
      open={showModal}
      okButtonProps={{ loading, disabled: !editUnits }}
      destroyOnHidden
      closable
      style={{ minWidth: 800 }}
      onCancel={onClose}
      onOk={() => {
        handleSave();
      }}
      okText={i18n.text("common.save")}
    >
      <UnitsForm
        editUnits={editUnits}
        onEdit={setEditUnits}
        unitLines={unitLines}
        searchValue={searchValue}
      />
    </Modal>
  );
};

const UnitsModal = () => {
  const unitLines = useAppSelector((state) => state.unit.unitLines);
  return (
    <ValidForm formData={unitLines}>
      <_UnitsModal />
    </ValidForm>
  );
};

export default UnitsModal;
