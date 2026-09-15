# 群组服务
from services import configService
from services.authService import authService
import httpx
from d_types import Resp

def get_server_base_url():
    url = configService.get_server_url()
    return url.rstrip('/')

async def _forward_request(url: str, req: dict, method: str = "POST"):
    token = authService.get_local_token()
    headers = {}
    if token:
        headers["Authorization"] = f"Bearer {token}"

    async with httpx.AsyncClient() as client:
        try:
            method_upper = method.upper()
            if method_upper == "GET":
                resp = await client.get(url, params=req, headers=headers, timeout=10.0)
            elif method_upper == "DELETE":
                resp = await client.delete(url, params=req, headers=headers, timeout=10.0)
            elif method_upper == "PUT":
                resp = await client.put(url, json=req, headers=headers, timeout=10.0)
            else:
                resp = await client.post(url, json=req, headers=headers, timeout=10.0)
            
            if 200 <= resp.status_code < 300:
                try:
                    r_json = resp.json()
                except Exception:
                    return Resp.fail("Invalid JSON response")
                if "code" not in r_json and r_json.get("success"):
                    return Resp.ok(r_json.get("data"))
                return r_json
            return Resp.fail(f"Request failed with status {resp.status_code}")
        except Exception as e:
            return Resp.fail(f"Request error: {str(e)}")

# 查询我所在的群组
async def myGroups(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/my"
    return await _forward_request(url, req, "GET")
       
# 查询没有我的群组       
async def notJoinedGroups(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/not-joined"
    return await _forward_request(url, req, "GET")

# 查询群组成员    
async def groupMembers(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/members"
    return await _forward_request(url, req, "GET")

# 查询非群组成员    
async def groupNotMembers(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/not-members"
    return await _forward_request(url, req, "GET")

# 批量邀请入群
async def batchInvite(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/batch-invite"
    resp = await _forward_request(url, req, "POST")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Batch invite failed")
    return resp

# 新建群组
async def createGroup(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups"
    resp = await _forward_request(url, req, "POST")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Create group failed")
    return resp

# 更新群组
async def updateGroup(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}"
    resp = await _forward_request(url, req, "PUT")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Update group failed")
    return resp

# 申请入群
async def applyGroup(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/apply"
    resp = await _forward_request(url, req, "POST")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Apply group failed")
    return resp

# 自由加入
async def joinGroup(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/join"
    resp = await _forward_request(url, req, "POST")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Join group failed")
    return resp

async def leaveGroup(group_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/leave"
    resp = await _forward_request(url, req, "POST")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Leave group failed")
    return resp

async def removeMember(group_id: str, user_id: str):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/groups/{group_id}/members/{user_id}"
    resp = await _forward_request(url, {}, "DELETE")
    if isinstance(resp, dict) and "success" in resp and "code" not in resp:
        if resp.get("success"):
            return Resp.ok(resp.get("data"))
        return Resp.fail(resp.get("message") or "Remove member failed")
    return resp

# 查询我的入群申请列表
async def myGroupApplications(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-applications/my"
    resp = await _forward_request(url, req, "GET")
    if not isinstance(resp, dict):
        return resp
    if resp.get("code") != 200:
        return resp

    data = resp.get("data") or {}
    if not isinstance(data, dict):
        return resp

    items = data.get("items") or []
    if not isinstance(items, list):
        items = []

    def _to_ms(ts):
        if ts is None:
            return None
        try:
            n = int(ts)
        except Exception:
            return ts
        if n > 10_000_000_000:
            return n
        return n * 1000

    normalized_list = []
    for it in items:
        if not isinstance(it, dict):
            continue
        group = it.get("group") or {}
        if not isinstance(group, dict):
            group = {}
        normalized_list.append(
            {
                "id": it.get("id"),
                "group_id": it.get("group_id") or group.get("id"),
                "group_name": it.get("group_name") or group.get("name"),
                "user_id": it.get("user_id"),
                "user_name": it.get("user_name") or it.get("username"),
                "status": it.get("status"),
                "message": it.get("message") or "",
                "review_message": it.get("review_message")
                if "review_message" in it
                else it.get("review_note"),
                "created_at": _to_ms(it.get("created_at")),
                "updated_at": _to_ms(it.get("updated_at")),
                "reviewed_by": it.get("reviewed_by"),
                "reviewed_at": _to_ms(it.get("reviewed_at")),
            }
        )

    resp["data"] = {
        "list": normalized_list,
        "total": data.get("total") or 0,
        "page": data.get("page") or 1,
        "page_size": data.get("page_size") or req.get("page_size") or 10,
    }
    return resp

# 查询需要我处理的入群申请列表
async def managedGroupApplications(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-applications/managed"
    resp = await _forward_request(url, req, "GET")
    if not isinstance(resp, dict):
        return resp
    if resp.get("code") != 200:
        return resp

    data = resp.get("data") or {}
    if not isinstance(data, dict):
        return resp

    items = data.get("items") or []
    if not isinstance(items, list):
        items = []

    def _to_ms(ts):
        if ts is None:
            return None
        try:
            n = int(ts)
        except Exception:
            return ts
        if n > 10_000_000_000:
            return n
        return n * 1000

    normalized_list = []
    for it in items:
        if not isinstance(it, dict):
            continue
        group = it.get("group") or {}
        if not isinstance(group, dict):
            group = {}
        user = it.get("user") or {}
        if not isinstance(user, dict):
            user = {}

        normalized_list.append(
            {
                "id": it.get("id"),
                "group_id": it.get("group_id") or group.get("id"),
                "group_name": it.get("group_name") or group.get("name"),
                "user_id": it.get("user_id") or user.get("id"),
                "user_name": it.get("user_name")
                or user.get("username")
                or user.get("name")
                or it.get("username"),
                "user_email": user.get("email"),
                "status": it.get("status"),
                "message": it.get("message") or "",
                "review_message": it.get("review_message")
                if "review_message" in it
                else it.get("review_note"),
                "created_at": _to_ms(it.get("created_at")),
                "updated_at": _to_ms(it.get("updated_at")),
                "reviewed_by": it.get("reviewed_by") or it.get("reviewer_id"),
                "reviewed_at": _to_ms(it.get("reviewed_at")),
            }
        )

    resp["data"] = {
        "list": normalized_list,
        "total": data.get("total") or 0,
        "page": data.get("page") or 1,
        "page_size": data.get("page_size") or req.get("page_size") or 10,
    }
    return resp

# 取消入群申请
async def cancelGroupApplication(application_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-applications/{application_id}/cancel"
    return await _forward_request(url, req, "PUT")

# 审核入群申请
async def reviewGroupApplication(application_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-applications/{application_id}/review"
    return await _forward_request(url, req, "PUT")

# 响应入群邀请
async def respondGroupInvitation(invitation_id: str, req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-invitations/{invitation_id}/respond"
    return await _forward_request(url, req, "PUT")

# 查询我发的入群邀请列表
async def myGroupInvitations(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-invitations/sent"

    forwarded_req = dict(req) if isinstance(req, dict) else {}
    if "page_size" in forwarded_req and "limit" not in forwarded_req:
        forwarded_req["limit"] = forwarded_req.get("page_size")
        forwarded_req.pop("page_size", None)

    resp = await _forward_request(url, forwarded_req, "GET")
    if not isinstance(resp, dict):
        return resp
    if resp.get("code") != 200:
        return resp

    data = resp.get("data") or {}
    if not isinstance(data, dict):
        return resp

    items = data.get("items") or []
    if not isinstance(items, list):
        items = []

    def _to_ms(ts):
        if ts is None:
            return None
        try:
            n = int(ts)
        except Exception:
            return ts
        if n > 10_000_000_000:
            return n
        return n * 1000

    normalized_list = []
    for it in items:
        if not isinstance(it, dict):
            continue
        group = it.get("group") or {}
        if not isinstance(group, dict):
            group = {}
        inviter = it.get("inviter") or {}
        if not isinstance(inviter, dict):
            inviter = {}
        invitee = it.get("invitee") or {}
        if not isinstance(invitee, dict):
            invitee = {}

        normalized_list.append(
            {
                "id": it.get("id"),
                "group_id": it.get("group_id") or group.get("id"),
                "group_name": group.get("name") or it.get("group_name"),
                "invitee_id": it.get("invitee_id") or invitee.get("id"),
                "invitee_name": invitee.get("username") or invitee.get("name"),
                "invitee_email": invitee.get("email"),
                "inviter_id": it.get("inviter_id") or inviter.get("id"),
                "inviter_name": inviter.get("username") or inviter.get("name"),
                "inviter_email": inviter.get("email"),
                "status": it.get("status"),
                "message": it.get("message") or "",
                "responded_at": _to_ms(it.get("responded_at")),
                "expires_at": _to_ms(it.get("expires_at")),
                "created_at": _to_ms(it.get("created_at")),
                "updated_at": _to_ms(it.get("updated_at")),
            }
        )

    resp["data"] = {
        "list": normalized_list,
        "total": data.get("total") or 0,
        "page": data.get("page") or 1,
        "page_size": data.get("limit")
        or data.get("page_size")
        or req.get("page_size")
        or forwarded_req.get("limit")
        or 10,
    }
    return resp

# 查询邀请我的入群邀请列表
async def toMeGroupInvitations(req):
    base_url = get_server_base_url()
    url = f"{base_url}/api/v1/group-invitations/my"
    forwarded_req = dict(req) if isinstance(req, dict) else {}
    if "page_size" in forwarded_req and "limit" not in forwarded_req:
        forwarded_req["limit"] = forwarded_req.get("page_size")
        forwarded_req.pop("page_size", None)

    resp = await _forward_request(url, forwarded_req, "GET")
    if not isinstance(resp, dict):
        return resp
    if resp.get("code") != 200:
        return resp

    data = resp.get("data") or {}
    if not isinstance(data, dict):
        return resp

    items = data.get("items") or []
    if not isinstance(items, list):
        items = []

    def _to_ms(ts):
        if ts is None:
            return None
        try:
            n = int(ts)
        except Exception:
            return ts
        if n > 10_000_000_000:
            return n
        return n * 1000

    normalized_list = []
    for it in items:
        if not isinstance(it, dict):
            continue
        group = it.get("group") or {}
        if not isinstance(group, dict):
            group = {}
        inviter = it.get("inviter") or {}
        if not isinstance(inviter, dict):
            inviter = {}
        invitee = it.get("invitee") or {}
        if not isinstance(invitee, dict):
            invitee = {}

        normalized_list.append(
            {
                "id": it.get("id"),
                "group_id": it.get("group_id") or group.get("id"),
                "group_name": group.get("name") or it.get("group_name"),
                "invitee_id": it.get("invitee_id") or invitee.get("id"),
                "invitee_name": invitee.get("username") or invitee.get("name"),
                "invitee_email": invitee.get("email"),
                "inviter_id": it.get("inviter_id") or inviter.get("id"),
                "inviter_name": inviter.get("username") or inviter.get("name"),
                "inviter_email": inviter.get("email"),
                "status": it.get("status"),
                "message": it.get("message") or "",
                "responded_at": _to_ms(it.get("responded_at")),
                "expires_at": _to_ms(it.get("expires_at")),
                "created_at": _to_ms(it.get("created_at")),
                "updated_at": _to_ms(it.get("updated_at")),
            }
        )

    resp["data"] = {
        "list": normalized_list,
        "total": data.get("total") or 0,
        "page": data.get("page") or 1,
        "page_size": data.get("limit")
        or data.get("page_size")
        or req.get("page_size")
        or forwarded_req.get("limit")
        or 10,
    }
    return resp
