# Variable scope definitions
from enum import Enum


class Scope(Enum):
    """Variable scope types"""
    FLOW = "flow"       # Flow-level variables
    NODE = "node"       # Node-level variables  
    LOOP = "loop"       # Loop scope variables
    SYSTEM = "system"   # System variables
    PAGE = "page"       # Page variables
