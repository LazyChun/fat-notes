import os
import json
import uuid
import time
import sqlite3
import threading
import asyncio
from datetime import datetime
from typing import Optional, List, Dict, Any
from fastapi import APIRouter
from services import configService
from services.blocksboardService.blocksboardService import read_board
from services.llmService.llmService import llm_provider
from services.agentService.agentService import agent_tool_provider
from utils import block as blockUtils
from d_types.RunInput import (
    RunStartInput,
    RunStopInput,
    RunListQuery,
    ScheduleRuleInput,
    ScheduleRuleUpdateInput,
    ScheduleRuleDeleteInput,
    BoardFlowWidgetsInput,
)
from d_types.Resp import Resp
from c_types import Flow
from engine.BlockFlowEngine import BlockFlowEngine

runApp = APIRouter()
_run_lock = threading.RLock()

# Flow widget types that can be "run"
FLOW_WIDGET_TYPES = ["think", "screenTask", "etlDag"]

# Cron scheduler state
_scheduler_task: Optional[asyncio.Task] = None
# Track last trigger time per board to avoid sending too many WS messages
_last_trigger_time: Dict[str, float] = {}
_last_trigger_lock = threading.Lock()


def _get_flow_from_widget(widget: dict):
    """Extract flow definition from a widget."""
    return blockUtils.get_flow_from_block(widget)


async def _execute_flow(flow_dict: dict) -> Dict[str, Any]:
    """Execute a single flow and return the result."""
    try:
        flow = Flow.Flow(**flow_dict)
        engine = BlockFlowEngine({
            "llm_provider": llm_provider,
            "agent_tool_provider": agent_tool_provider
        })
        result = await engine.execute(flow, inputs={})
        return {
            "success": result.success,
            "outputs": result.outputs,
            "error": result.error
        }
    except Exception as e:
        return {
            "success": False,
            "outputs": {},
            "error": str(e)
        }


def _get_run_root_dir() -> str:
    install_root = os.path.dirname(configService.get_extensions_path())
    path = os.path.normpath(os.path.join(install_root, "fatSearch"))
    os.makedirs(path, exist_ok=True)
    return path


def _get_run_db_path() -> str:
    return os.path.normpath(os.path.join(_get_run_root_dir(), "run.db"))


def _init_db():
    db_path = _get_run_db_path()
    conn = sqlite3.connect(db_path)
    cursor = conn.cursor()
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS run_records (
            id VARCHAR PRIMARY KEY,
            board_id VARCHAR NOT NULL,
            board_name VARCHAR,
            status VARCHAR NOT NULL DEFAULT 'running',
            started_at INTEGER,
            finished_at INTEGER,
            widgets_json TEXT,
            error_msg TEXT,
            run_type VARCHAR DEFAULT 'manual'
        )
    ''')
    # Migrate: add run_type column if missing
    try:
        cursor.execute("ALTER TABLE run_records ADD COLUMN run_type VARCHAR DEFAULT 'manual'")
    except:
        pass
    # Migrate: add schedule_rule_id column if missing
    try:
        cursor.execute("ALTER TABLE run_records ADD COLUMN schedule_rule_id VARCHAR")
    except:
        pass
    # Migrate: add schedule_rule_name column if missing
    try:
        cursor.execute("ALTER TABLE run_records ADD COLUMN schedule_rule_name VARCHAR")
    except:
        pass
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS schedule_rules (
            id VARCHAR PRIMARY KEY,
            board_id VARCHAR NOT NULL,
            board_name VARCHAR,
            name VARCHAR NOT NULL,
            cron_expr VARCHAR NOT NULL,
            enabled INTEGER NOT NULL DEFAULT 1,
            execution_count INTEGER DEFAULT 0,
            created_at INTEGER,
            updated_at INTEGER
        )
    ''')
    # Migrate: add execution_count column if missing
    try:
        cursor.execute("ALTER TABLE schedule_rules ADD COLUMN execution_count INTEGER DEFAULT 0")
    except:
        pass
    conn.commit()
    conn.close()


_init_db()


def _get_conn():
    conn = sqlite3.connect(_get_run_db_path())
    conn.row_factory = sqlite3.Row
    return conn


def _cron_match_field(field: str, value: int) -> bool:
    """Check if a single cron field matches the given value."""
    if field == "*":
        return True

    for part in field.split(","):
        part = part.strip()
        if "/" in part:
            # Handle step values like "*/5" or "0-30/5"
            range_part, step_str = part.split("/", 1)
            step = int(step_str)
            if range_part == "*":
                range_min, range_max = (0, 59)
            elif "-" in range_part:
                range_min, range_max = map(int, range_part.split("-"))
            else:
                range_min, range_max = (int(range_part), 59)
            if range_min <= value <= range_max and (value - range_min) % step == 0:
                return True
        elif "-" in part:
            start, end = map(int, part.split("-"))
            if start <= value <= end:
                return True
        else:
            if part.isdigit() and int(part) == value:
                return True
    return False


def _cron_matches(cron_expr: str, now: datetime) -> bool:
    """Check if a 5-field cron expression matches the current time."""
    parts = cron_expr.strip().split()
    if len(parts) != 5:
        return False

    return (
        _cron_match_field(parts[0], now.minute) and
        _cron_match_field(parts[1], now.hour) and
        _cron_match_field(parts[2], now.day) and
        _cron_match_field(parts[3], now.month) and
        _cron_match_field(parts[4], now.weekday())
    )


async def _execute_scheduled_flows(board_id: str):
    """Execute flows for a scheduled board and broadcast progress via WebSocket."""
    print(f"[Scheduler] Executing scheduled flows for board: {board_id}")
    try:
        from services.messageService.messageService import broadcast as _ws_broadcast

        board_data = read_board(board_id)
        if not board_data or not isinstance(board_data, dict):
            print(f"[Scheduler] Board {board_id}: read_board returned None or non-dict")
            return

        widgets = blockUtils.get_blocks(board_data)
        flow_widgets = [w for w in widgets if isinstance(w, dict) and w.get("type") in FLOW_WIDGET_TYPES]
        print(f"[Scheduler] Board {board_id}: found {len(flow_widgets)} flow widgets out of {len(widgets)} total widgets")

        for widget in flow_widgets:
            flow_dict = _get_flow_from_widget(widget)
            if not flow_dict:
                print(f"[Scheduler] Board {board_id}: widget {widget.get('id')} has no valid flow dict")
                continue

            print(f"[Scheduler] Board {board_id}: executing flow from widget {widget.get('id')} (type: {widget.get('type')})")
            try:
                flow = Flow.Flow(**flow_dict)
                engine = BlockFlowEngine({
                    "llm_provider": llm_provider,
                    "agent_tool_provider": agent_tool_provider
                })

                # Subscribe to all events to broadcast via WebSocket
                from engine.flow.events.emitter import FlowEventType
                for event_type in FlowEventType:
                    def _make_handler(et):
                        async def _handler(event):
                            try:
                                data = {
                                    "type": event.type.value if hasattr(event, 'type') else str(et.value),
                                    "session_id": getattr(event, 'session_id', ''),
                                    "timestamp": getattr(event, 'timestamp', 0),
                                    "data": getattr(event, 'data', {})
                                }
                                await _ws_broadcast({
                                    "type": "flowEvent",
                                    "data": data
                                })
                            except Exception:
                                pass
                        return _handler
                    engine.on_event(event_type, _make_handler(event_type))

                result = await engine.execute(flow, inputs={})
                if not result.success and result.error:
                    print(f"[Scheduler] Board {board_id}: flow error - {result.error}")
                else:
                    print(f"[Scheduler] Board {board_id}: flow executed successfully")
            except Exception as flow_err:
                print(f"[Scheduler] Board {board_id}: flow execution exception - {flow_err}")

    except Exception as e:
        import traceback
        print(f"[Scheduler] Error executing scheduled flows for board {board_id}: {e}")
        traceback.print_exc()


async def _scheduler_loop():
    """Cron scheduler loop - checks enabled schedule rules and executes flows directly."""
    _CHECK_INTERVAL = 30  # seconds
    _MIN_EXEC_GAP = 55  # seconds - prevent executing too frequently
    print("[Scheduler] Scheduler loop started")

    while True:
        try:
            conn = _get_conn()
            try:
                cursor = conn.execute("SELECT * FROM schedule_rules WHERE enabled = 1")
                rules = [dict(row) for row in cursor.fetchall()]
            finally:
                conn.close()

            print(f"[Scheduler] Checking {len(rules)} enabled schedule rules")

            if rules:
                now = datetime.now()
                print(f"[Scheduler] Current time: {now.strftime('%Y-%m-%d %H:%M:%S')}")
                for rule in rules:
                    cron_match = _cron_matches(rule["cron_expr"], now)
                    print(f"[Scheduler] Rule '{rule.get('name')}' (board={rule['board_id']}, cron={rule['cron_expr']}) match={cron_match}")
                    if cron_match:
                        # Check if there's a running scheduled record for this board
                        conn = _get_conn()
                        try:
                            cursor = conn.execute(
                                "SELECT * FROM run_records WHERE board_id = ? AND status = 'running' AND run_type = 'scheduled'",
                                (rule["board_id"],)
                            )
                            existing = cursor.fetchone()
                        finally:
                            conn.close()

                        if existing:
                            board_id = rule["board_id"]
                            # Prevent executing too frequently
                            current_time = time.time()
                            with _last_trigger_lock:
                                last_time = _last_trigger_time.get(board_id, 0)
                                if current_time - last_time < _MIN_EXEC_GAP:
                                    print(f"[Scheduler] Board {board_id}: execution skipped (last execution {current_time - last_time:.0f}s ago, min gap {_MIN_EXEC_GAP}s)")
                                    continue
                                _last_trigger_time[board_id] = current_time

                            print(f"[Scheduler] Board {board_id}: dispatching scheduled execution")
                            # Increment execution count
                            conn2 = _get_conn()
                            try:
                                conn2.execute(
                                    "UPDATE schedule_rules SET execution_count = execution_count + 1 WHERE board_id = ?",
                                    (board_id,)
                                )
                                conn2.commit()
                            finally:
                                conn2.close()
                            asyncio.create_task(_execute_scheduled_flows(board_id))
                        else:
                            print(f"[Scheduler] Board {rule['board_id']}: no running scheduled record found, skipping")
            else:
                print("[Scheduler] No enabled schedule rules found")

        except Exception as e:
            import traceback
            print(f"[Scheduler] Error in scheduler loop: {e}")
            traceback.print_exc()

        await asyncio.sleep(_CHECK_INTERVAL)


async def start_scheduler():
    """Start the cron scheduler as an async task."""
    global _scheduler_task
    if _scheduler_task is None:
        _scheduler_task = asyncio.create_task(_scheduler_loop())
        print("Cron scheduler started")


async def stop_scheduler():
    """Stop the cron scheduler."""
    global _scheduler_task
    if _scheduler_task:
        _scheduler_task.cancel()
        _scheduler_task = None
        print("Cron scheduler stopped")


@runApp.post("/start")
async def start_run(input: RunStartInput):
    run_type = getattr(input, 'runType', 'manual') or 'manual'
    run_id = str(uuid.uuid4())
    now = int(time.time())

    # For scheduled runs, check if there's already a running scheduled record for this board
    if run_type == "scheduled":
        with _run_lock:
            conn = _get_conn()
            try:
                cursor = conn.execute(
                    "SELECT * FROM run_records WHERE board_id = ? AND status = 'running' AND run_type = 'scheduled'",
                    (input.boardId,)
                )
                existing = cursor.fetchone()
                if existing:
                    # Already running, return existing record
                    item = dict(existing)
                    if item.get("widgets_json"):
                        try:
                            item["widgets_json"] = json.loads(item["widgets_json"])
                        except:
                            item["widgets_json"] = []
                    return Resp.ok(item)
            finally:
                conn.close()

    with _run_lock:
        conn = _get_conn()
        try:
            widgets_json = json.dumps(input.widgetIds or [])
            conn.execute('''
                INSERT INTO run_records (id, board_id, board_name, status, started_at, widgets_json, run_type, schedule_rule_id, schedule_rule_name)
                VALUES (?, ?, ?, 'running', ?, ?, ?, ?, ?)
            ''', (run_id, input.boardId, input.boardName or "", now, widgets_json, run_type,
                  input.scheduleRuleId or None, input.scheduleRuleName or None))
            conn.commit()
        finally:
            conn.close()

    return Resp.ok({
        "id": run_id,
        "board_id": input.boardId,
        "board_name": input.boardName or "",
        "status": "running",
        "started_at": now,
        "widgets_json": input.widgetIds or [],
        "run_type": run_type,
        "schedule_rule_id": input.scheduleRuleId or None,
        "schedule_rule_name": input.scheduleRuleName or None,
    })


async def _execute_run_background(run_id: str, board_id: str, widget_ids: List[str]):
    """Execute flows in background and update status when done."""
    error_msg = None
    
    try:
        # Get board data
        board_data = read_board(board_id)
        if not board_data or not isinstance(board_data, dict):
            error_msg = "Board not found"
            return
        
        # Get flow widgets
        widgets = blockUtils.get_blocks(board_data)
        flow_widgets = [w for w in widgets if isinstance(w, dict) and w.get("type") in FLOW_WIDGET_TYPES]
        
        # Filter by widget_ids if specified
        if widget_ids:
            flow_widgets = [w for w in flow_widgets if w.get("id") in widget_ids]
        
        # Execute each flow
        for widget in flow_widgets:
            flow_dict = _get_flow_from_widget(widget)
            if flow_dict:
                result = await _execute_flow(flow_dict)
                if not result["success"] and result["error"]:
                    error_msg = result["error"]
                    break
                    
    except Exception as e:
        error_msg = str(e)
    
    # Update status to completed/failed
    with _run_lock:
        conn = _get_conn()
        try:
            finished_at = int(time.time())
            status = "failed" if error_msg else "completed"
            conn.execute('''
                UPDATE run_records SET status = ?, finished_at = ?, error_msg = ? WHERE id = ?
            ''', (status, finished_at, error_msg, run_id))
            conn.commit()
        finally:
            conn.close()


@runApp.post("/stop")
def stop_run(input: RunStopInput):
    with _run_lock:
        conn = _get_conn()
        try:
            now = int(time.time())
            cursor = conn.execute(
                "SELECT * FROM run_records WHERE id = ?", (input.runId,)
            )
            row = cursor.fetchone()
            if not row:
                return Resp.fail("Run record not found")
            conn.execute('''
                UPDATE run_records SET status = 'completed', finished_at = ? WHERE id = ?
            ''', (now, input.runId))
            conn.commit()
            return Resp.ok({"id": input.runId, "status": "completed", "finished_at": now})
        finally:
            conn.close()


@runApp.post("/list")
def list_runs(query: RunListQuery):
    conn = _get_conn()
    try:
        where_clause = " WHERE 1=1"
        params = []
        if query.status:
            where_clause += " AND status = ?"
            params.append(query.status)

        count_sql = "SELECT COUNT(*) FROM run_records" + where_clause
        cursor = conn.execute(count_sql, params)
        total = cursor.fetchone()[0]

        sql = "SELECT * FROM run_records" + where_clause + " ORDER BY started_at DESC LIMIT ? OFFSET ?"
        list_params = list(params)
        list_params.extend([query.page_size, (query.page - 1) * query.page_size])
        cursor = conn.execute(sql, list_params)
        rows = cursor.fetchall()

        # Pre-fetch execution counts for scheduled runs
        scheduled_rows = [
            dict(r) for r in rows
            if dict(r).get("run_type") == "scheduled"
        ]
        execution_counts = {}
        schedule_rule_infos = {}  # schedule_rule_id -> {name, execution_count}
        if scheduled_rows:
            scheduled_board_ids = [r["board_id"] for r in scheduled_rows]
            placeholders = ",".join(["?"] * len(scheduled_board_ids))
            cursor2 = conn.execute(
                f"SELECT board_id, id, name, execution_count FROM schedule_rules WHERE board_id IN ({placeholders})",
                scheduled_board_ids,
            )
            for sr in cursor2.fetchall():
                execution_counts[sr["board_id"]] = sr["execution_count"]
                schedule_rule_infos[sr["board_id"]] = {
                    "id": sr["id"],
                    "name": sr["name"],
                }

        result = []
        for row in rows:
            item = dict(row)
            if item.get("widgets_json"):
                try:
                    item["widgets_json"] = json.loads(item["widgets_json"])
                except:
                    item["widgets_json"] = []
            if item.get("run_type") == "scheduled":
                item["execution_count"] = execution_counts.get(item["board_id"], 0)
                # Populate schedule_rule info from lookup if not already set
                info = schedule_rule_infos.get(item["board_id"])
                if info:
                    if not item.get("schedule_rule_id"):
                        item["schedule_rule_id"] = info["id"]
                    if not item.get("schedule_rule_name"):
                        item["schedule_rule_name"] = info["name"]
            result.append(item)

        return Resp.ok({"list": result, "total": total})
    finally:
        conn.close()


@runApp.post("/schedule/add")
def add_schedule_rule(input: ScheduleRuleInput):
    with _run_lock:
        conn = _get_conn()
        try:
            rule_id = str(uuid.uuid4())
            now = int(time.time())
            conn.execute('''
                INSERT INTO schedule_rules (id, board_id, board_name, name, cron_expr, enabled, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ''', (rule_id, input.boardId, input.boardName or "", input.name, input.cronExpr, 1 if input.enabled else 0, now, now))
            conn.commit()
            return Resp.ok({
                "id": rule_id,
                "board_id": input.boardId,
                "board_name": input.boardName or "",
                "name": input.name,
                "cron_expr": input.cronExpr,
                "enabled": input.enabled,
                "execution_count": 0,
                "created_at": now,
                "updated_at": now,
            })
        finally:
            conn.close()


@runApp.post("/schedule/update")
def update_schedule_rule(input: ScheduleRuleUpdateInput):
    with _run_lock:
        conn = _get_conn()
        try:
            cursor = conn.execute("SELECT * FROM schedule_rules WHERE id = ?", (input.id,))
            row = cursor.fetchone()
            if not row:
                return Resp.fail("Schedule rule not found")

            now = int(time.time())
            updates = []
            params = []
            if input.name is not None:
                updates.append("name = ?")
                params.append(input.name)
            if input.cronExpr is not None:
                updates.append("cron_expr = ?")
                params.append(input.cronExpr)
            if input.enabled is not None:
                updates.append("enabled = ?")
                params.append(1 if input.enabled else 0)
            updates.append("updated_at = ?")
            params.append(now)
            params.append(input.id)

            sql = f"UPDATE schedule_rules SET {', '.join(updates)} WHERE id = ?"
            conn.execute(sql, params)
            conn.commit()

            cursor = conn.execute("SELECT * FROM schedule_rules WHERE id = ?", (input.id,))
            updated_row = cursor.fetchone()
            item = dict(updated_row)
            item["enabled"] = bool(item["enabled"])
            return Resp.ok(item)
        finally:
            conn.close()


@runApp.post("/schedule/delete")
def delete_schedule_rule(input: ScheduleRuleDeleteInput):
    with _run_lock:
        conn = _get_conn()
        try:
            cursor = conn.execute("SELECT * FROM schedule_rules WHERE id = ?", (input.id,))
            row = cursor.fetchone()
            if not row:
                return Resp.fail("Schedule rule not found")
            conn.execute("DELETE FROM schedule_rules WHERE id = ?", (input.id,))
            conn.commit()
            return Resp.ok()
        finally:
            conn.close()


@runApp.post("/schedule/list")
def list_schedule_rules():
    conn = _get_conn()
    try:
        cursor = conn.execute("SELECT * FROM schedule_rules ORDER BY created_at DESC")
        rows = cursor.fetchall()
        result = []
        for row in rows:
            item = dict(row)
            item["enabled"] = bool(item["enabled"])
            result.append(item)
        return Resp.ok({"list": result, "total": len(result)})
    finally:
        conn.close()


@runApp.post("/boardFlowWidgets")
def check_board_flow_widgets(input: BoardFlowWidgetsInput):
    """Check if a board has flow widgets and return them."""
    try:
        board_data = read_board(input.boardId)
        if not board_data or not isinstance(board_data, dict):
            return Resp.ok({"hasFlow": False, "flowWidgets": []})
        widgets = blockUtils.get_blocks(board_data)
        flow_widgets = [w for w in widgets if isinstance(w, dict) and w.get("type") in FLOW_WIDGET_TYPES]
        return Resp.ok({
            "hasFlow": len(flow_widgets) > 0,
            "flowWidgets": [{"id": w.get("id"), "name": blockUtils.get_title(w), "type": w.get("type")} for w in flow_widgets],
        })
    except Exception as e:
        return Resp.ok({"hasFlow": False, "flowWidgets": []})
