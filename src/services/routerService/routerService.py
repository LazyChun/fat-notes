# 路由服务

from typing import Optional, Dict, Any
from services.messageService.messageService import sent_msg

class RouterService:
    """
    提供前后端统一的路由跳转服务，通过 WebSocket 触发前端的导航行为
    """

    @staticmethod
    async def navigate_to(client_id: str, target_type: str, target_id: str, params: Optional[Dict[str, Any]] = None):
        """
        触发前端跳转到指定的目标
        
        :param client_id: 前端客户端唯一标识 (clientId)
        :param target_type: 跳转目标类型 ("menu" - 左侧主菜单, "board" - 工作区看板)
        :param target_id: 目标标识 (如 "database", "files", 或者具体的 boardId)
        :param params: 附带的跳转参数 (字典格式)
        """
        payload = {
            "type": "routeEvent",
            "data": {
                "targetType": target_type,
                "targetId": target_id,
                "params": params or {}
            }
        }
        await sent_msg(client_id, payload)

routerService = RouterService()
