import sqlite3
import os
from datetime import datetime
from typing import Dict, List, Optional

class DBChatManager:
    def __init__(self, db_path: str):
        self.db_path = db_path
        self._init_db()
    
    def _init_db(self):
        """初始化数据库，创建ai_chat表"""
        os.makedirs(os.path.dirname(self.db_path), exist_ok=True)
        
        conn = sqlite3.connect(self.db_path)
        conn.execute('PRAGMA encoding = "UTF-8"')
        cursor = conn.cursor()
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS ai_chat (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                summary TEXT,
                created_at TIMESTAMP NOT NULL,
                updated_at TIMESTAMP NOT NULL
            )
        ''')
        conn.commit()
        conn.close()
    
    def _sanitize_text(self, text: str) -> str:
        """清理文本，移除无法在数据库中存储的字符"""
        if not isinstance(text, str):
            return str(text) if text else ""
        try:
            text.encode('gbk')
            return text
        except Exception as e:
            print(f"DEBUG: GBK encode failed for text containing emoji: {e}")
            result = text.encode('gbk', errors='replace').decode('gbk')
            print(f"DEBUG: Sanitized: {repr(text[:30])} -> {repr(result[:30])}")
            return result
    
    def create_chat(self, chat_id: str, name: str, summary: str = "") -> bool:
        """创建新的聊天会话"""
        now = datetime.now().isoformat()
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute('PRAGMA encoding = "UTF-8"')
            cursor = conn.cursor()
            cursor.execute(
                "INSERT INTO ai_chat (id, name, summary, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
                (chat_id, self._sanitize_text(name), self._sanitize_text(summary), now, now)
            )
            conn.commit()
            conn.close()
            return True
        except Exception:
            return False
    
    def get_chats(self) -> List[Dict]:
        """获取所有聊天会话"""
        try:
            with sqlite3.connect(self.db_path) as conn:
                cursor = conn.cursor()
                cursor.execute("SELECT id, name, summary, created_at, updated_at FROM ai_chat ORDER BY updated_at DESC")
                rows = cursor.fetchall()
                
                chats = []
                for row in rows:
                    chats.append({
                        "id": row[0],
                        "name": row[1],
                        "summary": row[2],
                        "createdAt": row[3],
                        "updatedAt": row[4]
                    })
                return chats
        except Exception:
            return []
    
    def get_chat(self, chat_id: str) -> Optional[Dict]:
        """获取指定聊天会话"""
        try:
            with sqlite3.connect(self.db_path) as conn:
                cursor = conn.cursor()
                cursor.execute(
                    "SELECT id, name, summary, created_at, updated_at FROM ai_chat WHERE id = ?",
                    (chat_id,)
                )
                row = cursor.fetchone()
                
                if row:
                    return {
                        "id": row[0],
                        "name": row[1],
                        "summary": row[2],
                        "createdAt": row[3],
                        "updatedAt": row[4]
                    }
                return None
        except Exception:
            return None
    
    def update_chat(self, chat_id: str, name: Optional[str] = None, summary: Optional[str] = None) -> bool:
        """更新聊天会话"""
        now = datetime.now().isoformat()
        try:
            conn = sqlite3.connect(self.db_path)
            conn.execute('PRAGMA encoding = "UTF-8"')
            cursor = conn.cursor()
            
            updates = []
            params = []
            
            if name is not None:
                updates.append("name = ?")
                params.append(self._sanitize_text(name))
            if summary is not None:
                updates.append("summary = ?")
                params.append(self._sanitize_text(summary))
            
            updates.append("updated_at = ?")
            params.append(now)
            params.append(chat_id)
            
            sql = f"UPDATE ai_chat SET {', '.join(updates)} WHERE id = ?"
            cursor.execute(sql, params)
            conn.commit()
            conn.close()
            return cursor.rowcount > 0
        except Exception:
            return False
    
    def delete_chat(self, chat_id: str) -> bool:
        """删除聊天会话"""
        try:
            with sqlite3.connect(self.db_path) as conn:
                cursor = conn.cursor()
                cursor.execute("DELETE FROM ai_chat WHERE id = ?", (chat_id,))
                conn.commit()
                return cursor.rowcount > 0
        except Exception:
            return False
