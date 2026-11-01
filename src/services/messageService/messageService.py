from fastapi import APIRouter,WebSocket,BackgroundTasks,WebSocketDisconnect
from typing import  Dict
from utils.apiSecurity import is_websocket_authorized

msgApp = APIRouter()

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str,WebSocket] = {}

    async def connect(self, websocket: WebSocket,clientId:str):
        await websocket.accept()
        self.active_connections[clientId] =websocket

    def disconnect(self, websocket: WebSocket,clientId:str):
        del self.active_connections[clientId]
    
    async def send_msg_to(self,clientId:str,message:dict):
        ws = self.active_connections[clientId]
        await ws.send_json(message)

    async def broadcast(self, message: dict):
        for key in self.active_connections:
            connection = self.active_connections[key]
            await connection.send_json(message)

manager = ConnectionManager()

@msgApp.websocket("/connect/{clientId}/ws")
async def websocket_endpoint(websocket:WebSocket,clientId:str):
    if not is_websocket_authorized(websocket.cookies, websocket.headers):
        # 未授权连接在接受前关闭，避免暴露消息通道 - By AICode
        await websocket.close(code=1008)
        return
    await manager.connect(websocket,clientId)
    try:
        while True:
            data = await websocket.receive_json()
            print(data)
    except WebSocketDisconnect:
        manager.disconnect(websocket,clientId)

async def sent_msg(clientId:str,message:dict):
    await manager.send_msg_to(clientId, message)

async def broadcast(message:dict):
    await manager.broadcast(message)


