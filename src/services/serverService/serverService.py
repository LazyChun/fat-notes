# 转接服务
from fastapi import APIRouter, Request
from .modules import groupService

serverApp = APIRouter()

@serverApp.get("/myGroups")
async def myGroups(request: Request):
    return await groupService.myGroups(dict(request.query_params))

@serverApp.get("/notJoinedGroups")
async def notJoinedGroups(request: Request):
    return await groupService.notJoinedGroups(dict(request.query_params))

@serverApp.get("/myGroupApplications")
async def myGroupApplications(request: Request):
    return await groupService.myGroupApplications(dict(request.query_params))

@serverApp.get("/managedGroupApplications")
async def managedGroupApplications(request: Request):
    return await groupService.managedGroupApplications(dict(request.query_params))

@serverApp.get("/myGroupInvitations")
async def myGroupInvitations(request: Request):
    return await groupService.myGroupInvitations(dict(request.query_params))

@serverApp.get("/toMeGroupInvitations")
async def toMeGroupInvitations(request: Request):
    return await groupService.toMeGroupInvitations(dict(request.query_params))

@serverApp.put("/group-applications/{application_id}/cancel")
async def cancelGroupApplication(application_id: str, request: Request):
    payload = await request.json()
    return await groupService.cancelGroupApplication(
        application_id, payload if isinstance(payload, dict) else {}
    )

@serverApp.put("/group-applications/{application_id}/review")
async def reviewGroupApplication(application_id: str, request: Request):
    payload = await request.json()
    return await groupService.reviewGroupApplication(
        application_id, payload if isinstance(payload, dict) else {}
    )

@serverApp.put("/group-invitations/{invitation_id}/respond")
async def respondGroupInvitation(invitation_id: str, request: Request):
    payload = await request.json()
    return await groupService.respondGroupInvitation(
        invitation_id, payload if isinstance(payload, dict) else {}
    )

@serverApp.get("/groups/{group_id}/members")
async def groupMembers(group_id: str, request: Request):
    return await groupService.groupMembers(group_id, dict(request.query_params))

@serverApp.get("/groups/{group_id}/not-members")
async def groupNotMembers(group_id: str, request: Request):
    return await groupService.groupNotMembers(group_id, dict(request.query_params))

@serverApp.post("/groups/{group_id}/batch-invite")
async def batchInvite(group_id: str, request: Request):
    payload = await request.json()
    return await groupService.batchInvite(group_id, payload if isinstance(payload, dict) else {})

@serverApp.post("/groups")
async def createGroup(request: Request):
    payload = await request.json()
    return await groupService.createGroup(payload if isinstance(payload, dict) else {})

@serverApp.put("/groups/{group_id}")
async def updateGroup(group_id: str, request: Request):
    payload = await request.json()
    return await groupService.updateGroup(group_id, payload if isinstance(payload, dict) else {})

@serverApp.post("/groups/{group_id}/apply")
async def applyGroup(group_id: str, request: Request):
    payload = await request.json()
    return await groupService.applyGroup(group_id, payload if isinstance(payload, dict) else {})

@serverApp.post("/groups/{group_id}/join")
async def joinGroup(group_id: str, request: Request):
    payload = await request.json()
    return await groupService.joinGroup(group_id, payload if isinstance(payload, dict) else {})

@serverApp.post("/groups/{group_id}/leave")
async def leaveGroup(group_id: str, request: Request):
    payload = await request.json()
    return await groupService.leaveGroup(group_id, payload if isinstance(payload, dict) else {})

@serverApp.delete("/groups/{group_id}/members/{user_id}")
async def removeMember(group_id: str, user_id: str):
    return await groupService.removeMember(group_id, user_id)
