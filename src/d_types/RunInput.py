from pydantic import BaseModel
from typing import Optional, List


class RunStartInput(BaseModel):
    boardId: str
    boardName: Optional[str] = ""
    widgetIds: Optional[List[str]] = []
    runType: Optional[str] = "manual"  # "manual" | "scheduled"
    scheduleRuleId: Optional[str] = None
    scheduleRuleName: Optional[str] = None


class RunStopInput(BaseModel):
    runId: str


class RunListQuery(BaseModel):
    status: Optional[str] = ""  # "running" | "completed" | "failed" | ""
    page: int = 1
    page_size: int = 20


class ScheduleRuleInput(BaseModel):
    boardId: str
    boardName: Optional[str] = ""
    name: str
    cronExpr: str
    enabled: bool = True


class ScheduleRuleUpdateInput(BaseModel):
    id: str
    name: Optional[str] = None
    cronExpr: Optional[str] = None
    enabled: Optional[bool] = None


class ScheduleRuleDeleteInput(BaseModel):
    id: str


class BoardFlowWidgetsInput(BaseModel):
    boardId: str
