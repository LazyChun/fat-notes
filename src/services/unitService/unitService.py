from fastapi import APIRouter
from d_types import Resp,LayoutInput,Infos,UnitInput
from services import configService,updateService,fileService

unitApp = APIRouter()

DEFAULT_UNITS = [
    #（单位id,单位类型，单位名称国际化id,进位值,下级进位单位id,单位描述,单位分类）
    # 重量单位
    ("ng","default","unit.ng",1000,"μg","unit.description.ng","weight"),
    ("μg","default","unit.μg",1000,"mg","unit.description.μg","weight"),
    ("mg","default","unit.mg",1000,"g","unit.description.mg","weight"),
    ("g","default","unit.g",1000,"kg","unit.description.g","weight"),
    ("kg","default","unit.kg",1000,"t","unit.description.kg","weight"),
    ("t","default","unit.t",0,"","unit.description.t","weight"),
    # 长度单位
    ("nm","default","unit.nm",1000,"μm","unit.description.nm","length"),
    ("μm","default","unit.um",1000,"mm","unit.description.um","length"), # 注意这里μm的国际化key用了um，保持和已有风格一致
    ("mm","default","unit.mm",10,"cm","unit.description.mm","length"),
    ("cm","default","unit.cm",100,"m","unit.description.cm","length"),
    ("m","default","unit.m",1000,"km","unit.description.m","length"),
    ("km","default","unit.km",0,"","unit.description.km","length"),
    # 时间单位 
    ("ns","default","unit.ns",1000,"μs","unit.description.ns","time"),
    ("μs","default","unit.us",1000,"ms","unit.description.us","time"), # 注意这里μs的国际化key用了us，保持和已有风格一致
    ("ms","default","unit.ms",1000,"s","unit.description.ms","time"),
    ("s","default","unit.s",60,"min","unit.description.s","time"),
    ("min","default","unit.min",60,"h","unit.description.min","time"),
    ("h","default","unit.h",24,"day","unit.description.h","time"),
    ("day","default","unit.day",0,"","unit.description.day","time"),
    # 数据单位 
    ("b","default","unit.b",8,"B","unit.description.b","data"),
    ("B","default","unit.B",1024,"KB","unit.description.B","data"),
    ("KB","default","unit.KB",1024,"MB","unit.description.KB","data"),
    ("MB","default","unit.MB",1024,"GB","unit.description.MB","data"),
    ("GB","default","unit.GB",1024,"TB","unit.description.GB","data"),
    ("TB","default","unit.TB",1024,"PB","unit.description.TB","data"),
    ("PB","default","unit.PB",1024,"EB","unit.description.PB","data"),
    ("EB","default","unit.EB",1024,"ZB","unit.description.EB","data"),
    ("ZB","default","unit.ZB",1024,"YB","unit.description.ZB","data"),
    ("YB","default","unit.YB",1024,"BB","unit.description.YB","data"),
    ("BB","default","unit.BB",1024,"NB","unit.description.BB","data"),
    ("NB","default","unit.NB",1024,"DB","unit.description.NB","data"),
    ("DB","default","unit.DB",0,"","unit.description.DB","data"),
    # 能量单位
    ("J","default","unit.J",1000,"kJ","unit.description.J","energy"),
    ("kJ","default","unit.kJ",1000,"MJ","unit.description.kJ","energy"), # 千焦到兆焦
    ("MJ","default","unit.MJ",1000,"GJ","unit.description.MJ","energy"), # 兆焦到吉焦
    ("GJ","default","unit.GJ",0,"","unit.description.GJ","energy"),      # 吉焦
    # 卡路里
    ("cal","default","unit.cal",1000,"kcal","unit.description.cal","energy"),
    ("kcal","default","unit.kcal",0,"","unit.description.kcal","energy"), # 也称为大卡，食物热量单位
    ("eV","default","unit.eV",1000,"keV","unit.description.eV","energy"),
    ("keV","default","unit.keV",1000,"MeV","unit.description.keV","energy"),
    ("MeV","default","unit.MeV",1000,"GeV","unit.description.MeV","energy"),
    ("GeV","default","unit.GeV",0,"","unit.description.GeV","energy"),
    ("BTU","default","unit.BTU",0,"","unit.description.BTU","energy"),
    ("kWh","default","unit.kWh",0,"","unit.description.kWh","energy"),
    # 面积单位
    ("cm²","default","unit.cm2",100,"dm²","unit.description.cm2","area"),
    ("dm²","default","unit.dm2",100,"m²","unit.description.dm2","area"),
    ("m²","default","unit.m2",1000000,"km²","unit.description.m2","area"), # 平方米到平方千米，1 km² = 1,000,000 m²
    ("km²","default","unit.km2",0,"","unit.description.km2","area"),
    ("ha","default","unit.ha",10000,"m²","unit.description.ha","area"), # 公顷到平方米，1 ha = 10,000 m²
    # 温度单位
    ("°C","default","unit.celsius",0,"","unit.description.celsius","temperature"),
    # 体积单位
    ("cm³","default","unit.cm3",1000,"dm³","unit.description.cm3","volume"), # 立方厘米，1 cm³ = 1 mL
    ("dm³","default","unit.dm3",1000,"m³","unit.description.dm3","volume"), # 立方分米，1 dm³ = 1 L
    ("m³","default","unit.m3",0,"","unit.description.m3","volume"),    # 立方米
    # 电流单位
    ("μA","default","unit.uA",1000,"mA","unit.description.uA","current"),  # 微安
    ("mA","default","unit.mA",1000,"A","unit.description.mA","current"),    # 毫安
    ("A","default","unit.A",1000,"kA","unit.description.A","current"),      # 安培
    ("kA","default","unit.kA",0,"","unit.description.kA","current"),     # 千安培
    # 电压单位
    ("μV","default","unit.uV",1000,"mV","unit.description.uV","voltage"),  # 微伏
    ("mV","default","unit.mV",1000,"V","unit.description.mV","voltage"),    # 毫伏
    ("V","default","unit.V",1000,"kV","unit.description.V","voltage"),      # 伏特
    ("kV","default","unit.kV",0,"","unit.description.kV","voltage"),     # 千伏
    # 电阻单位
    ("mΩ","default","unit.mOhm",1000,"Ω","unit.description.mOhm","resistance"), # 毫欧
    ("Ω","default","unit.ohm",1000,"kΩ","unit.description.ohm","resistance"),    # 欧姆
    ("kΩ","default","unit.kOhm",1000,"MΩ","unit.description.kOhm","resistance"), # 千欧
    ("MΩ","default","unit.MOhm",0,"","unit.description.MOhm","resistance"),  # 兆欧
    # 百分比单位
    ("%","default","unit.percent",100,"","unit.description.percent","percent"),  # 兆欧
    ("‰","default","unit.permille",1000,"","unit.description.permille","percent"),  # 兆欧
    ("‱","default","unit.permyriad",10000,"","unit.description.permyriad","percent")  # 兆欧
    ]

def get_units_path():
    units_path = configService.get_last_closed_folder()
    return units_path + '/confs/customUnits.json'

# 保存自定义单位
@unitApp.post("/saveUnitLines",response_model = Resp )
async def save_unit_lines(input:UnitInput.UnitLines):
    lines = input.lines
    units = []
    for line in lines:
       for unit in line:
          if unit.type == "custom":
             units.append(unit.model_dump())
    try:
     fileService.write_json(get_units_path(), units)
    except Exception as e:
     print("error",e)
     return Resp.fail("保持单位失败")
    return Resp.ok()

# 查询单位
@unitApp.post("/getAllUnits",response_model = Resp)
async def findAllUnitLines():
    units = getDefaultUnits() 
    try:
      customUnits = fileService.read_json_to_dict(get_units_path())
      if customUnits:
         units = customUnits + units  
    except Exception as e:
      print("error",e)
    return Resp.ok(units)

# 默认单位转换为dict
def getDefaultUnits():
   defaultUnits = []
   for unit in DEFAULT_UNITS:
      dUnit = {"id":unit[0],"type":unit[1],"name":unit[2],"placeValue":unit[3],"nextUnitId":unit[4],"description":unit[5],"category":unit[6]}
      defaultUnits.append(dUnit)
   return defaultUnits