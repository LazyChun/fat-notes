import subprocess
import os
from fastapi import APIRouter
from pydantic import BaseModel
from d_types.Resp import Resp
from services import configService

gitApp = APIRouter()

class GitConfigDto(BaseModel):
    auto_commit: bool
    commit_on_close: bool
    commit_interval: int

@gitApp.get("/config")
def get_git_config():
    config = configService.get_git_config()
    return Resp.ok(config)

@gitApp.post("/config")
def set_git_config(config: GitConfigDto):
    configService.set_git_config(config.dict())
    return Resp.ok(True)

@gitApp.get("/log")
def get_git_log():
    git_dir = configService.get_last_closed_folder()
    if not os.path.exists(os.path.join(git_dir, ".git")):
        return Resp.ok([])
    
    # Run git log command to get commit history
    # Format: hash|author|date|message|refs
    cmd = ['git', 'log', '--pretty=format:%H|%an|%ad|%D|%s', '--date=iso', '-n', '50']
    try:
        result = subprocess.run(cmd, cwd=git_dir, capture_output=True, text=True, encoding='utf-8')
        if result.returncode != 0:
            return Resp.fail(f"Git log failed: {result.stderr}")
            
        logs = []
        for line in result.stdout.split('\n'):
            if not line:
                continue
            parts = line.split('|', 4)
            if len(parts) >= 5:
                logs.append({
                    "hash": parts[0],
                    "author": parts[1],
                    "date": parts[2],
                    "refs": parts[3],
                    "message": parts[4]
                })
        return Resp.ok(logs)
    except Exception as e:
        return Resp.fail(str(e))
