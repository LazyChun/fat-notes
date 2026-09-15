from py_expression_eval import Parser
from typing import Dict,List
from utils import arr

# 获取表达式变了
def getExpressionVars(expression:str):
   parser = Parser()
   expr = parser.parse(expression)
   vars = expr.variables()
   return vars

# 检查表达式是否正确
def checkExpression(expression:str, useableVars:List[str]):
    parser = Parser()
    expr = parser.parse(expression)
    vars = expr.variables()
    if arr.find(vars,lambda v:not arr.find(useableVars,lambda uV:uV == v)):
      return False
    variables = {}
    for vKey in vars:
       variables[vKey] = 1
    try:
       expr.evaluate(variables)
       return True
    except SyntaxError as e:
       print(f"语法错误：{e}")
    except Exception as e:
       print(f"表达式错误：{e}")
    return False

#计算表达式值
def calcExpression(expression:str, variables:Dict):
    parser = Parser()
    if "round" in parser.ops1:
        del parser.ops1["round"]
    parser.functions["round"] = round
    expr = parser.parse(expression)
    try:
       return expr.evaluate(variables)
    except Exception as e:
       print(f"表达式错误：{e}")
    return 0