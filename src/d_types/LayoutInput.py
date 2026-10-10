from pydantic import BaseModel
from typing import List
from d_types import PanelInput

class LayoutInput(BaseModel):
    layoutShowPrimarySidebar:bool
    layoutShowSecondarySidebar:bool
    layoutShowPanelSidebar:bool
    layoutShowActivityBar:bool
    layoutShowStatusBar:bool
    layoutLeft:bool
    layoutPanel:str
    primarySidebarSize:float
    secondarySidebarSize:float
    panelSize:float
    splitPanels:List[PanelInput.PanelInput]
    activePanelId:str