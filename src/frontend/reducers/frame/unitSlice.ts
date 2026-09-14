import {
  createSlice,
  createAsyncThunk,
  SliceCaseReducers,
  SliceSelectors,
} from "@reduxjs/toolkit";
import { unit, basic } from "utils";
import { head, last } from "lodash";

// 获取所有单位
export const onLoadUnits = createAsyncThunk("unit/fetchUnits", async () => {
  const resp = await $.post<UnitState.Unit[]>("app/unit/getAllUnits");
  if (resp.isOk) {
    return resp.data;
  }
  return [];
});

// 保存单位
export const onSaveUnitLines = createAsyncThunk(
  "unit/saveUnitLines",
  async (params: { unitLines: UnitState.UnitLine[] }, thunkAPI) => {
    const { unitLines } = params;
    const lines = unitLines
      .filter((line) => {
        const headUnit = head(line.units);
        if (headUnit.type === "default") {
          return false;
        }
        return true;
      })
      .map((line) =>
        line.units.map((u) => ({ ...u, category: line.category })),
      );
    const resp = await $.post("app/unit/saveUnitLines", { lines });
    if (resp.isOk) {
      // 保存成功后重新加载变量
      thunkAPI.dispatch(onLoadUnits());
    }
    thunkAPI.dispatch(onShowUnits(false));
  },
);

export const unitSlice = createSlice<
  UnitState.Value,
  SliceCaseReducers<UnitState.Value>,
  string,
  SliceSelectors<UnitState.Value>
>({
  name: "unit",
  initialState: { units: [], unitLines: [], showModal: false, loading: false },
  reducers: {
    onShowUnits: (state, action) => {
      const playload = action.payload;
      state.showModal = playload;
      // 关闭的时候重置unitLines
      if (!playload) {
        state.unitLines = unit.createUnitLines(state.units);
      }
    },
    onUpdateSearch: (state, action) => {
      const playload = action.payload;
      state.searchValue = playload;
    },
    onAddUnitLine: (state) => {
      const category = basic.uuid(6);
      const newLine: UnitState.UnitLine = {
        id: basic.uuid(),
        category: category,
        units: [
          {
            id: basic.uuid(),
            category,
            type: "custom",
            name: undefined,
            placeValue: undefined,
            nextUnitId: "",
          },
        ],
      };
      state.unitLines = [newLine, ...state.unitLines];
    },
    onAddUnit: (state, action) => {
      const { leftId, category, lineId } = action.payload;
      const lines = state.unitLines;
      const newLines = lines.map((l) => {
        if (l.id === lineId) {
          const newUnit: UnitState.Unit = {
            id: basic.uuid(),
            category,
            type: "custom",
            name: undefined,
            placeValue: undefined,
            nextUnitId: "",
          };
          let insertIndex = l.units.length - 1;
          const newUnits = l.units.map((u, index) => {
            if (u.id === leftId) {
              insertIndex = index;
              return { ...u, nextUnitId: newUnit.id };
            }
            return u;
          });
          newUnits.splice(insertIndex + 1, 0, newUnit);
          return { ...l, units: newUnits };
        }
        return l;
      });
      state.unitLines = newLines;
    },
    onRemoveUnit: (state, action) => {
      const { unitId, lineId } = action.payload;
      const lines = state.unitLines;
      const line = lines.find((l) => l.id === lineId);
      let removeIndex = -1;
      line.units = line.units.filter((u, index) => {
        removeIndex = index;
        return u.id !== unitId;
      });
      const lineLength = line.units.length;
      if (removeIndex === lineLength) {
        const lastUnit = last(line.units);
        lastUnit.nextUnitId = "";
      } else if (removeIndex > 0) {
        const leftUnit = line.units[removeIndex - 1];
        const nowUnit = line.units[removeIndex];
        leftUnit.nextUnitId = nowUnit.id;
      }
      state.unitLines = lines;
    },
    onRemoveUnitLine: (state, action) => {
      const { category } = action.payload;
      const lines = state.unitLines;
      state.unitLines = lines.filter((l) => l.category !== category);
    },
    onUpdateUnit: (state, action) => {
      const { unitId, key, value, lineId } = action.payload;
      const lines = state.unitLines;
      const line = lines.find((l) => l.id === lineId);
      line.units = line.units.map((u) => {
        if (u.id === unitId) {
          return { ...u, [key]: value };
        }
        return u;
      });
      state.unitLines = lines;
    },
    onUpdateLineCategory: (state, action) => {
      const { categoryId, category } = action.payload;
      const lines = state.unitLines;
      const line = lines.find((l) => l.id === categoryId);
      line.category = category;
      state.unitLines = lines;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(onLoadUnits.fulfilled, (state, action) => {
        state.units = action.payload;
        state.unitLines = unit.createUnitLines(action.payload);
        state.loading = false;
      })
      .addCase(onSaveUnitLines.pending, (state, _) => {
        state.loading = true;
      });
  },
});

export const {
  onShowUnits,
  onUpdateSearch,
  onAddUnitLine,
  onAddUnit,
  onRemoveUnit,
  onRemoveUnitLine,
  onUpdateUnit,
  onUpdateLineCategory,
} = unitSlice.actions;

export default unitSlice.reducer;
