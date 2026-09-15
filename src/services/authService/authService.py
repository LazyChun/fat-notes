# 授权服务
from fastapi import APIRouter, Request
from pydantic import BaseModel
import httpx
from d_types import Resp
from services import configService
import os
import json
from urllib.parse import urlparse
from typing import List, Optional

authApp = APIRouter()

class LoginRequest(BaseModel):
    email: str
    password: str

class RegisterRequest(BaseModel):
    username: str
    email: str
    password: str
    verification_code: str = None

class ResendVerificationRequest(BaseModel):
    email: str

# 内存中存储token，或者可以持久化存储
_token_store = {
    "access_token": None,
    "user": None
}

def get_token_file_path():
    user_conf_path = configService.get_user_conf_path()
    return os.path.join(user_conf_path, "token.json")

def save_token_to_file(token, user):
    try:
        token_path = get_token_file_path()
        data = {
            "access_token": token,
            "user": user
        }
        with open(token_path, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Error saving token: {e}")

def load_token_from_file():
    try:
        token_path = get_token_file_path()
        if os.path.exists(token_path):
            with open(token_path, 'r', encoding='utf-8') as f:
                data = json.load(f)
                _token_store["access_token"] = data.get("access_token")
                _token_store["user"] = data.get("user")
    except Exception as e:
        print(f"Error loading token: {e}")

def clear_token_file():
    try:
        token_path = get_token_file_path()
        if os.path.exists(token_path):
            os.remove(token_path)
    except Exception as e:
        print(f"Error clearing token file: {e}")

# 启动时加载token
load_token_from_file()

def log_request_if_needed(url, params=None):
    if configService.is_dev() and configService.get_env("SHOW_REQ_LOG") == "true":
        print(f"Request URL: {url}")
        if params:
            print(f"Request Params: {params}")

def get_server_base_url():
    url = configService.get_server_url()
    # 确保url没有尾部斜杠
    return url.rstrip('/')

def _build_async_client(base_url: str) -> httpx.AsyncClient:
    host = (urlparse(base_url).hostname or "").lower()
    trust_env = host not in {"localhost", "127.0.0.1", "::1"}
    return httpx.AsyncClient(trust_env=trust_env)

@authApp.get("/token")
async def get_token():
    try:
        load_token_from_file()
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        user = _token_store.get("user")
        return Resp.ok({"accessToken": token, "access_token": token, "user": user})
    except Exception as e:
        return Resp.fail(f"Get token error: {str(e)}")

@authApp.post("/login")
async def login(req: LoginRequest):
    try:
        base_url = get_server_base_url()
        async with _build_async_client(base_url) as client:
            url = f"{base_url}/api/v1/auth/login"
            log_request_if_needed(url, req.dict())
            response = await client.post(
                url,
                json=req.dict(),
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                # Check for success flag or code 200
                is_success = data.get("success") is True or data.get("code") == 200
                auth_data = data.get("data")

                if is_success and auth_data:
                    # Get token with fallback for snake_case
                    token = auth_data.get("accessToken") or auth_data.get("access_token")
                    
                    if token:
                        if "accessToken" not in auth_data:
                            auth_data["accessToken"] = token
                        if "access_token" not in auth_data:
                            auth_data["access_token"] = token
                    
                    # Normalize user data for frontend compatibility
                    user = auth_data.get("user", {})
                    if user:
                        if "created_at" in user and "createdAt" not in user:
                            user["createdAt"] = user["created_at"]
                        if "avatar_url" in user and "avatar" not in user:
                            user["avatar"] = user["avatar_url"]
                        auth_data["user"] = user

                    # 保存token到本地
                    _token_store["access_token"] = token
                    _token_store["user"] = user
                    # 持久化存储
                    save_token_to_file(token, _token_store["user"])
                    
                    # Ensure we return a Resp compatible format if the upstream doesn't provide it
                    if "code" not in data:
                        return Resp.ok(auth_data)
                    return data
                else:
                    return data
            else:
                return Resp.fail(f"Login failed: {response.status_code}")
    except Exception as e:
        return Resp.fail(f"Login error: {str(e)}")

@authApp.post("/resend-verification")
async def resend_verification(req: ResendVerificationRequest):
    try:
        base_url = get_server_base_url()
        url = f"{base_url}/api/v1/auth/send-verification-code"
        async with _build_async_client(base_url) as client:
            url = f"{base_url}/api/v1/auth/send-verification-code"
            log_request_if_needed(url, req.dict())
            try:
                response = await client.post(
                    url,
                    json=req.dict(),
                    timeout=10.0
                )
            except Exception as e:
                print(f"URL: {url}")
                print(f"Body: {req.dict()}")
                print(f"Error: {type(e).__name__}: {str(e)}")
                raise
            if response.status_code == 200:
                return response.json()
            else:
                return Resp.fail(f"Failed to send verification code: {response.status_code}")
    except Exception as e:
        return Resp.fail(f"Error sending verification code: {type(e).__name__}: {str(e)}")

@authApp.post("/register")
async def register(req: RegisterRequest):
    try:
        base_url = get_server_base_url()
        async with _build_async_client(base_url) as client:
            url = f"{base_url}/api/v1/auth/register"
            log_request_if_needed(url, req.dict())
            response = await client.post(
                url,
                json=req.dict(),
                timeout=10.0
            )
            
            if response.status_code in [200, 201]:
                data = response.json()
                auth_data = data.get("data", {})
                if auth_data and (auth_data.get("access_token") or auth_data.get("accessToken")):
                    # 保存token到本地
                    token = auth_data.get("access_token") or auth_data.get("accessToken")
                    
                    # Normalize user data
                    user = auth_data.get("user", {})
                    if user:
                        if "created_at" in user and "createdAt" not in user:
                            user["createdAt"] = user["created_at"]
                        if "avatar_url" in user and "avatar" not in user:
                            user["avatar"] = user["avatar_url"]
                        auth_data["user"] = user

                    _token_store["access_token"] = token
                    _token_store["user"] = user
                    # 持久化存储
                    save_token_to_file(token, _token_store["user"])
                
                # Ensure we return a Resp compatible format if the upstream doesn't provide it
                if "code" not in data:
                    return Resp.ok(auth_data)
                return data
            else:
                try:
                    return response.json()
                except:
                    return Resp.fail(f"Register failed: {response.status_code}")
    except Exception as e:
        return Resp.fail(f"Register error: {str(e)}")

@authApp.post("/logout")
async def logout():
    try:
        base_url = get_server_base_url()
        token = _token_store.get("access_token")
        
        if token:
            async with _build_async_client(base_url) as client:
                url = f"{base_url}/api/v1/auth/logout"
                log_request_if_needed(url)
                await client.post(
                    url,
                    headers={"Authorization": f"Bearer {token}"},
                    json={}, # logout might need body
                    timeout=5.0
                )
        
        _token_store["access_token"] = None
        _token_store["user"] = None
        # 清除持久化存储
        clear_token_file()
        return Resp.success("Logout successful")
    except Exception as e:
        # 即使远程注销失败，本地也应该清除token
        _token_store["access_token"] = None
        _token_store["user"] = None
        clear_token_file()
        return Resp.fail(f"Logout error: {str(e)}")

@authApp.get("/me")
async def get_me():
    try:
        # 如果本地有缓存的用户信息，直接返回? 或者每次都去校验?
        # 最好是每次都去校验，或者在启动时校验
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
            
        base_url = get_server_base_url()
        async with _build_async_client(base_url) as client:
            url = f"{base_url}/api/v1/auth/me"
            log_request_if_needed(url)
            response = await client.get(
                url,
                headers={"Authorization": f"Bearer {token}"},
                timeout=10.0
            )
            
            if response.status_code == 200:
                data = response.json()
                is_success = data.get("success") is True or data.get("code") == 200
                if not is_success:
                    return data if "code" in data else Resp.fail(data.get("message") or "Get user info failed")

                payload = data.get("data") or {}
                user = payload
                if isinstance(payload, dict) and isinstance(payload.get("user"), dict):
                    user = payload.get("user") or {}

                if isinstance(user, dict) and user:
                    if "username" not in user and "userName" in user:
                        user["username"] = user.get("userName")
                    if "created_at" in user and "createdAt" not in user:
                        user["createdAt"] = user["created_at"]
                    if "avatar_url" in user and "avatar" not in user:
                        user["avatar"] = user["avatar_url"]

                _token_store["user"] = user
                return Resp.ok(user)
            else:
                # token可能过期
                _token_store["access_token"] = None
                _token_store["user"] = None
                clear_token_file()
                return Resp.fail("Session expired")
    except Exception as e:
        return Resp.fail(f"Get user info error: {str(e)}")

# 查询我的功能

async def _fetch_my_latest_func_versions(token: str):
    base_url = get_server_base_url()
    async with _build_async_client(base_url) as client:
        url = f"{base_url}/api/v1/funcs/my-latest-versions"
        log_request_if_needed(url)
        response = await client.get(
            url,
            headers={"Authorization": f"Bearer {token}"},
            timeout=10.0,
        )
        if response.status_code == 405:
            response = await client.post(
                url,
                json={},
                headers={"Authorization": f"Bearer {token}"},
                timeout=10.0,
            )

        if response.status_code == 200:
            data = response.json()
            if isinstance(data, dict) and "code" not in data and data.get("success"):
                return Resp.ok(data.get("data"))
            return data

        if response.status_code == 401:
            _token_store["access_token"] = None
            _token_store["user"] = None
            clear_token_file()
            return Resp.fail("Session expired")
        if response.status_code == 403:
            try:
                return response.json()
            except Exception:
                return Resp.fail("Permission denied")

        return Resp.fail(f"Request failed: {response.status_code}")

async def _fetch_my_latest_skill_versions(token: str):
    base_url = get_server_base_url()
    async with _build_async_client(base_url) as client:
        url = f"{base_url}/api/v1/skills/my-latest-versions"
        log_request_if_needed(url)
        response = await client.get(
            url,
            headers={"Authorization": f"Bearer {token}"},
            timeout=10.0,
        )
        if response.status_code == 405:
            response = await client.post(
                url,
                json={},
                headers={"Authorization": f"Bearer {token}"},
                timeout=10.0,
            )

        if response.status_code == 200:
            data = response.json()
            if isinstance(data, dict) and "code" not in data and data.get("success"):
                return Resp.ok(data.get("data"))
            return data

        if response.status_code == 401:
            _token_store["access_token"] = None
            _token_store["user"] = None
            clear_token_file()
            return Resp.fail("Session expired")
        if response.status_code == 403:
            try:
                return response.json()
            except Exception:
                return Resp.fail("Permission denied")

        return Resp.fail(f"Request failed: {response.status_code}")

async def _fetch_my_latest_extension_versions(token: str):
    base_url = get_server_base_url()
    async with _build_async_client(base_url) as client:
        url = f"{base_url}/api/v1/extensions/my-latest-versions"
        log_request_if_needed(url)
        response = await client.get(
            url,
            headers={"Authorization": f"Bearer {token}"},
            timeout=10.0,
        )
        if response.status_code == 405:
            response = await client.post(
                url,
                json={},
                headers={"Authorization": f"Bearer {token}"},
                timeout=10.0,
            )

        if response.status_code == 200:
            data = response.json()
            if isinstance(data, dict) and "code" not in data and data.get("success"):
                return Resp.ok(data.get("data"))
            return data

        if response.status_code == 401:
            _token_store["access_token"] = None
            _token_store["user"] = None
            clear_token_file()
            return Resp.fail("Session expired")
        if response.status_code == 403:
            try:
                return response.json()
            except Exception:
                return Resp.fail("Permission denied")

        return Resp.fail(f"Request failed: {response.status_code}")

async def forward_request(url_path: str, req: dict = None, method: str = "POST", files: dict = None, headers: dict = None, timeout: float = 10.0):
    token = get_local_token()
    req_headers = headers or {}
    if token:
        req_headers["Authorization"] = f"Bearer {token}"

    base_url = get_server_base_url()
    url = f"{base_url}{url_path}"

    async with _build_async_client(base_url) as client:
        try:
            method_upper = method.upper()
            if method_upper == "GET":
                resp = await client.get(url, params=req, headers=req_headers, timeout=timeout)
            elif method_upper == "DELETE":
                resp = await client.delete(url, params=req, headers=req_headers, timeout=timeout)
            elif method_upper == "PUT":
                resp = await client.put(url, json=req, headers=req_headers, timeout=timeout)
            else:
                if files:
                    resp = await client.post(url, data=req, files=files, headers=req_headers, timeout=timeout)
                else:
                    resp = await client.post(url, json=req, headers=req_headers, timeout=timeout)
            
            if 200 <= resp.status_code < 300:
                try:
                    r_json = resp.json()
                except Exception:
                    return Resp.ok({"message": "Request successful"})
                if "code" not in r_json and r_json.get("success"):
                    return Resp.ok(r_json.get("data"))
                return r_json
            else:
                try:
                    r_json = resp.json()
                    return r_json
                except:
                    return Resp.fail(f"Request failed with status {resp.status_code}: {resp.text}")
        except Exception as e:
            return Resp.fail(f"Request error: {str(e)}")

@authApp.get("/funcs/my-latest-versions")
async def my_latest_func_versions_get():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_func_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")



@authApp.post("/funcs/my-latest-versions")
async def my_latest_func_versions_post():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_func_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

@authApp.get("/skills/my-latest-versions")
async def my_latest_skill_versions_get():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_skill_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")


@authApp.post("/skills/my-latest-versions")
async def my_latest_skill_versions_post():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_skill_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

@authApp.get("/extensions/my-latest-versions")
async def my_latest_extension_versions_get():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_extension_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

@authApp.post("/extensions/my-latest-versions")
async def my_latest_extension_versions_post():
    try:
        token = _token_store.get("access_token")
        if not token:
            return Resp.fail("Not logged in")
        return await _fetch_my_latest_extension_versions(token)
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

@authApp.put("/skills/{skill_id}/config")
async def update_skill_config(skill_id: str, request: Request):
    try:
        payload = await request.json()
        return await forward_request(f"/api/v1/skills/{skill_id}/config", req=payload, method="PUT")
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

@authApp.get("/skills/{skill_id}")
async def get_skill(skill_id: str):
    try:
        return await forward_request(f"/api/v1/skills/{skill_id}", method="GET")
    except Exception as e:
        return Resp.fail(f"Request error: {str(e)}")

# 获取本地存储的token（供其他服务内部使用）
def get_local_token():
    return _token_store.get("access_token")

def get_local_user():
    return _token_store.get("user")
