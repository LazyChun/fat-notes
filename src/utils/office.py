import os
import json
import uuid
import base64
import io
import struct
import tempfile

EMU_PER_PX = 9525

def _uuid():
    return uuid.uuid4().__str__()

def _emu_to_px(value, fallback=0):
    try:
        return max(round(float(value) / EMU_PER_PX), 0)
    except Exception:
        return fallback

def _read_rgb(value, fallback=None):
    try:
        rgb = getattr(value, "rgb", None)
        if rgb:
            return f"#{rgb}"
    except Exception:
        pass
    return fallback

def _read_fill_color(fill, fallback=None):
    try:
        fore_color = getattr(fill, "fore_color", None)
        if fore_color:
            color = _read_rgb(fore_color, None)
            if color:
                return color
    except Exception:
        pass
    return fallback

def _read_line_color(line, fallback=None):
    color = _read_rgb(getattr(line, "color", None), None)
    if color:
        return color
    return _read_fill_color(getattr(line, "fill", None), fallback)

def _line_border_style(line) -> str:
    try:
        dash_name = str(getattr(getattr(line, "dash_style", None), "name", "") or "").lower()
    except Exception:
        dash_name = ""
    if "dot" in dash_name:
        return "dotted"
    if "dash" in dash_name:
        return "dashed"
    return "solid"

def _shape_kind(shape) -> str:
    return str(getattr(getattr(shape, "shape_type", None), "name", "") or "").lower()

def _shape_rotation(shape) -> float:
    try:
        return float(getattr(shape, "rotation", 0) or 0)
    except Exception:
        return 0

def _shape_text(shape) -> str:
    text_frame = getattr(shape, "text_frame", None)
    if text_frame is not None:
        parts = []
        for paragraph in text_frame.paragraphs:
            paragraph_text = "".join(str(run.text or "") for run in paragraph.runs)
            if not paragraph_text:
                paragraph_text = str(getattr(paragraph, "text", "") or "")
            parts.append(paragraph_text)
        text = "\n".join(parts).strip()
        if text:
            return text
    text = str(getattr(shape, "text", "") or "").strip()
    return text

def _shape_text_style(shape):
    style = {
        "color": "#1f1f1f",
        "fontSize": 28,
        "fontWeight": 400,
        "textAlign": "left",
        "lineHeight": 1.4,
        "backgroundColor": "transparent",
        "borderRadius": 12,
        "opacity": 1
    }
    fill_color = _read_fill_color(getattr(shape, "fill", None), None)
    if fill_color:
        style["backgroundColor"] = fill_color
    text_frame = getattr(shape, "text_frame", None)
    if text_frame is None:
        return style
    for paragraph in text_frame.paragraphs:
        line_spacing = getattr(paragraph, "line_spacing", None)
        try:
            if isinstance(line_spacing, (int, float)) and float(line_spacing) > 0:
                style["lineHeight"] = round(float(line_spacing), 2)
            elif getattr(line_spacing, "pt", None) and style["fontSize"]:
                style["lineHeight"] = round(float(line_spacing.pt) / float(style["fontSize"]), 2)
        except Exception:
            pass
        align = str(getattr(getattr(paragraph, "alignment", None), "name", "") or "").lower()
        if align == "center":
            style["textAlign"] = "center"
        elif align == "right":
            style["textAlign"] = "right"
        elif align == "justify":
            style["textAlign"] = "justify"
        for run in paragraph.runs:
            if not str(run.text or "").strip():
                continue
            font = getattr(run, "font", None)
            if font is None:
                continue
            color = _read_rgb(getattr(font, "color", None), None)
            if color:
                style["color"] = color
            size = getattr(getattr(font, "size", None), "pt", None)
            if size:
                style["fontSize"] = round(float(size))
            if getattr(font, "bold", None):
                style["fontWeight"] = 700
            font_name = getattr(font, "name", None)
            if font_name:
                style["fontFamily"] = font_name
            return style
    return style

def _get_shape_type_from_pptx(shape):
    try:
        auto_shape_type = getattr(shape, "auto_shape_type", None)
        if auto_shape_type is None:
            return "rectangle"
            
        type_name = str(getattr(auto_shape_type, "name", "") or "").lower()
        
        # MSO_AUTO_SHAPE_TYPE string matching
        if "oval" in type_name or "circle" in type_name or "ellipse" in type_name:
            return "ellipse"
        elif "rounded_rectangle" in type_name:
            return "rounded-rectangle"
        elif "isosceles_triangle" in type_name or "triangle" in type_name and "right" not in type_name:
            return "triangle"
        elif "right_triangle" in type_name:
            return "right-triangle"
        elif "diamond" in type_name:
            return "diamond"
        elif "regular_pentagon" in type_name or "pentagon" in type_name:
            return "pentagon"
        elif "hexagon" in type_name:
            return "hexagon"
        elif "octagon" in type_name:
            return "octagon"
        elif "star" in type_name:
            return "star"
        elif "heart" in type_name:
            return "heart"
        elif "right_arrow" in type_name:
            return "arrow-right"
        elif "left_arrow" in type_name:
            return "arrow-left"
        elif "up_arrow" in type_name:
            return "arrow-up"
        elif "down_arrow" in type_name:
            return "arrow-down"
        elif "math_plus" in type_name or "plus" in type_name:
            return "plus"
        elif "math_minus" in type_name or "minus" in type_name:
            return "minus"
        elif "math_multiply" in type_name or "multiply" in type_name:
            return "multiply"
        elif "math_divide" in type_name or "divide" in type_name:
            return "divide"
            
        return "rectangle"
    except Exception:
        return "rectangle"

def _shape_is_ellipse(shape) -> bool:
    shape_name = str(getattr(shape, "name", "") or "").lower()
    auto_shape_type = ""
    try:
        auto_shape_type = str(getattr(getattr(shape, "auto_shape_type", None), "name", "") or "").lower()
    except Exception:
        pass
    return any(keyword in shape_name or keyword in auto_shape_type for keyword in ["ellipse", "oval", "circle"])

def _shape_border_radius(shape):
    if _shape_is_ellipse(shape):
        return 9999
    shape_name = str(getattr(shape, "name", "") or "").lower()
    auto_shape_type = ""
    try:
        auto_shape_type = str(getattr(getattr(shape, "auto_shape_type", None), "name", "") or "").lower()
    except Exception:
        pass
    if "round" in shape_name or "round" in auto_shape_type:
        return 18
    return 12

def _shape_style(shape, fill_fallback="#e6f4ff", stroke_fallback="#1677ff"):
    fill_color = _read_fill_color(getattr(shape, "fill", None), fill_fallback)
    line = getattr(shape, "line", None)
    stroke = _read_line_color(line, stroke_fallback)
    stroke_width = 0
    try:
        stroke_width = max(round(float(getattr(line, "width", 0) or 0) / 12700), 0)
    except Exception:
        pass
    if stroke_width == 0 and stroke:
        stroke_width = 1
    border_style = _line_border_style(line)
    return {
        "fill": fill_color,
        "stroke": stroke,
        "strokeWidth": stroke_width,
        "borderRadius": _shape_border_radius(shape),
        "opacity": 1,
        "border": {
            "color": stroke,
            "width": stroke_width,
            "style": border_style
        }
    }

def _merge_text_box_style(text_style, box_style):
    merged_style = dict(text_style or {})
    box_style = box_style or {}
    fill_color = box_style.get("fill")
    stroke_color = box_style.get("stroke")
    stroke_width = box_style.get("strokeWidth")
    if fill_color:
        merged_style["backgroundColor"] = fill_color
    if stroke_color:
        merged_style["stroke"] = stroke_color
        merged_style["border"] = {
            "color": stroke_color,
            "width": stroke_width or 1,
            "style": (box_style.get("border") or {}).get("style", "solid")
        }
    if stroke_width is not None:
        merged_style["strokeWidth"] = stroke_width
    if box_style.get("borderRadius") is not None:
        merged_style["borderRadius"] = box_style.get("borderRadius")
    if box_style.get("opacity") is not None:
        merged_style["opacity"] = box_style.get("opacity")
    return merged_style

def _image_src(shape):
    image = getattr(shape, "image", None)
    if image is None:
        return ""
    content_type = str(getattr(image, "content_type", "") or "").strip()
    ext = str(getattr(image, "ext", "") or "").strip().lstrip(".").lower()
    if not content_type:
        if ext == "jpg":
            ext = "jpeg"
        content_type = f"image/{ext or 'png'}"
    blob = getattr(image, "blob", None)
    if not blob:
        return ""
    encoded = base64.b64encode(blob).decode("utf-8")
    return f"data:{content_type};base64,{encoded}"

def _iter_slide_shapes(shapes):
    for shape in shapes:
        child_shapes = getattr(shape, "shapes", None)
        if child_shapes is not None and _shape_kind(shape) == "group":
            for child in _iter_slide_shapes(child_shapes):
                yield child
            continue
        yield shape

def extract_document_from_pptx(abs_path: str) -> str:
    from pptx import Presentation

    prs = Presentation(abs_path)
    slides = []
    default_width = _emu_to_px(prs.slide_width, 1280) or 1280
    default_height = _emu_to_px(prs.slide_height, 720) or 720
    for slide_index, slide in enumerate(prs.slides):
        background_color = "#ffffff"
        try:
            background_color = _read_fill_color(slide.background.fill, background_color) or background_color
        except Exception:
            pass
        elements = []
        text_title = ""
        for z_index, shape in enumerate(_iter_slide_shapes(slide.shapes)):
            shape_type = _shape_kind(shape)
            x = _emu_to_px(getattr(shape, "left", 0))
            y = _emu_to_px(getattr(shape, "top", 0))
            width = _emu_to_px(getattr(shape, "width", 0), 120)
            height = _emu_to_px(getattr(shape, "height", 0), 80)
            base_element = {
                "id": _uuid(),
                "name": str(getattr(shape, "name", "") or f"Element {z_index + 1}"),
                "x": x,
                "y": y,
                "width": width or 120,
                "height": height or 80,
                "rotation": _shape_rotation(shape),
                "zIndex": z_index + 1,
                "animation": {
                    "type": "none",
                    "duration": 0.5,
                    "delay": 0
                }
            }
            text = _shape_text(shape)
            if text:
                if not text_title:
                    text_title = text.splitlines()[0].strip()
                text_style = _shape_text_style(shape)
                if shape_type in ("auto_shape", "freeform", "canvas", "text_box", "placeholder"):
                    text_style = _merge_text_box_style(text_style, _shape_style(shape, None, None))
                elements.append({
                    **base_element,
                    "type": "text",
                    "text": text,
                    "style": text_style
                })
                continue
            if shape_type == "picture":
                src = _image_src(shape)
                if not src:
                    continue
                elements.append({
                    **base_element,
                    "type": "image",
                    "src": src,
                    "alt": str(getattr(shape, "name", "") or "image"),
                    "style": {
                        **_shape_style(shape, None, None),
                        "borderRadius": 16,
                        "opacity": 1,
                    }
                })
                continue
            if shape_type in ("auto_shape", "freeform", "canvas", "text_box", "placeholder"):
                elements.append({
                    **base_element,
                    "type": "shape",
                    "shapeType": _get_shape_type_from_pptx(shape),
                    "style": _shape_style(shape)
                })
        slides.append({
            "id": _uuid(),
            "title": text_title or f"Slide {slide_index + 1}",
            "width": default_width,
            "height": default_height,
            "backgroundColor": background_color,
            "elements": elements
        })
    doc_data = {
        "id": _uuid(),
        "title": os.path.splitext(os.path.basename(abs_path))[0] or "FatPPT",
        "themeColor": "#1677ff",
        "slides": slides or [{
            "id": _uuid(),
            "title": "Slide 1",
            "width": default_width,
            "height": default_height,
            "backgroundColor": "#ffffff",
            "elements": []
        }]
    }
    return json.dumps(doc_data, ensure_ascii=False)

def _px_to_emu(value, fallback=0):
    try:
        return max(int(round(float(value) * EMU_PER_PX)), 0)
    except Exception:
        return fallback

def _to_number(value, fallback=0):
    try:
        return float(value)
    except Exception:
        return fallback

def _parse_color_value(value, fallback=None):
    if isinstance(value, str):
        text = value.strip()
        if not text:
            return fallback
        if text.lower() == "transparent":
            return None
        if text.startswith("#"):
            text = text[1:]
        elif text.startswith("rgb"):
            start = text.find("(")
            end = text.find(")")
            if start >= 0 and end > start:
                parts = [part.strip() for part in text[start + 1:end].split(",")]
                if len(parts) >= 3:
                    try:
                        return "".join(f"{max(0, min(255, int(float(part)))):02X}" for part in parts[:3])
                    except Exception:
                        return fallback
        if len(text) == 6 and all(ch in "0123456789abcdefABCDEF" for ch in text):
            return text.upper()
    if isinstance(value, dict):
        for key in ("rgb", "value", "hex"):
            next_value = value.get(key)
            parsed = _parse_color_value(next_value, None)
            if parsed:
                return parsed
    return fallback

def _apply_fill(fill, color_value):
    color = _parse_color_value(color_value, None)
    if not color:
        try:
            fill.background()
        except Exception:
            pass
        return
    from pptx.dml.color import RGBColor
    fill.solid()
    fill.fore_color.rgb = RGBColor.from_string(color)

def _apply_line(line, style):
    style = style or {}
    border = style.get("border") or {}
    stroke_color = _parse_color_value(style.get("stroke"), None) or _parse_color_value(border.get("color"), None)
    stroke_width = style.get("strokeWidth")
    if stroke_width is None:
        stroke_width = border.get("width")
    try:
        stroke_width = float(stroke_width or 0)
    except Exception:
        stroke_width = 0
    if not stroke_color or stroke_width <= 0:
        try:
            line.fill.background()
        except Exception:
            pass
        try:
            line.width = 0
        except Exception:
            pass
        return
    from pptx.dml.color import RGBColor
    from pptx.enum.dml import MSO_LINE_DASH_STYLE
    line.fill.solid()
    line.fill.fore_color.rgb = RGBColor.from_string(stroke_color)
    line.width = _px_to_emu(stroke_width, EMU_PER_PX)
    border_style = str(border.get("style") or "solid").lower()
    if border_style == "dotted":
        line.dash_style = MSO_LINE_DASH_STYLE.ROUND_DOT
    elif border_style == "dashed":
        line.dash_style = MSO_LINE_DASH_STYLE.DASH
    else:
        line.dash_style = MSO_LINE_DASH_STYLE.SOLID

def _apply_rotation(shape, element):
    try:
        shape.rotation = float(element.get("rotation") or 0)
    except Exception:
        pass

def _alignment_value(text_align):
    from pptx.enum.text import PP_ALIGN
    mapping = {
        "center": PP_ALIGN.CENTER,
        "right": PP_ALIGN.RIGHT,
        "justify": PP_ALIGN.JUSTIFY,
    }
    return mapping.get(str(text_align or "").lower(), PP_ALIGN.LEFT)

def _apply_text_style(paragraph, run, element_style):
    from pptx.dml.color import RGBColor
    from pptx.util import Pt
    element_style = element_style or {}
    paragraph.alignment = _alignment_value(element_style.get("textAlign"))
    try:
        paragraph.line_spacing = float(element_style.get("lineHeight") or 1.2)
    except Exception:
        pass
    font = run.font
    font_name = element_style.get("fontFamily")
    if font_name:
        font.name = str(font_name)
    font_size = element_style.get("fontSize")
    try:
        if font_size:
            font.size = Pt(float(font_size))
    except Exception:
        pass
    font_weight = element_style.get("fontWeight")
    try:
        font.bold = float(font_weight or 0) >= 600
    except Exception:
        font.bold = str(font_weight).lower() in ("bold", "bolder", "600", "700", "800", "900")
    font_color = _parse_color_value(element_style.get("color"), None)
    if font_color:
        font.color.rgb = RGBColor.from_string(font_color)

def _apply_text_box_style(shape, element_style):
    element_style = element_style or {}
    _apply_fill(shape.fill, element_style.get("backgroundColor"))
    _apply_line(shape.line, element_style)

def _shape_type_for_element(element, style):
    from pptx.enum.shapes import MSO_AUTO_SHAPE_TYPE
    shape_type_str = str(element.get("shapeType") or "").lower()
    
    shape_mapping = {
        "rectangle": "RECTANGLE",
        "rounded-rectangle": "ROUNDED_RECTANGLE",
        "ellipse": "OVAL",
        "triangle": "ISOSCELES_TRIANGLE",
        "right-triangle": "RIGHT_TRIANGLE",
        "diamond": "DIAMOND",
        "pentagon": "REGULAR_PENTAGON",
        "hexagon": "HEXAGON",
        "octagon": "OCTAGON",
        "star": "STAR_5_POINTED",
        "heart": "HEART",
        "arrow-right": "RIGHT_ARROW",
        "arrow-left": "LEFT_ARROW",
        "arrow-up": "UP_ARROW",
        "arrow-down": "DOWN_ARROW",
        "plus": "MATH_PLUS",
        "minus": "MATH_MINUS",
        "multiply": "MATH_MULTIPLY",
        "divide": "MATH_DIVIDE"
    }
    
    if shape_type_str in shape_mapping:
        enum_name = shape_mapping[shape_type_str]
        # Fallback to RECTANGLE if the exact enum is not found
        return getattr(MSO_AUTO_SHAPE_TYPE, enum_name, MSO_AUTO_SHAPE_TYPE.RECTANGLE)
        
    border_radius = _to_number(style.get("borderRadius"), 0)
    if border_radius > 12:
        return MSO_AUTO_SHAPE_TYPE.ROUNDED_RECTANGLE
    return MSO_AUTO_SHAPE_TYPE.RECTANGLE

def _has_visible_box_style(style):
    style = style or {}
    background_color = _parse_color_value(style.get("backgroundColor"), None)
    if background_color:
        return True
    border = style.get("border") or {}
    stroke_color = _parse_color_value(style.get("stroke"), None) or _parse_color_value(border.get("color"), None)
    stroke_width = _to_number(style.get("strokeWidth") if style.get("strokeWidth") is not None else border.get("width"), 0)
    return bool(stroke_color and stroke_width > 0)

def _build_text_shape(slide, element, left, top, width, height, style):
    if _has_visible_box_style(style):
        shape = slide.shapes.add_shape(_shape_type_for_element(element, style), left, top, width, height)
        _apply_text_box_style(shape, style)
    else:
        shape = slide.shapes.add_textbox(left, top, width, height)
    text_frame = shape.text_frame
    text_frame.clear()
    text_frame.word_wrap = True
    text_frame.margin_left = 0
    text_frame.margin_right = 0
    text_frame.margin_top = 0
    text_frame.margin_bottom = 0
    return shape, text_frame

def _decode_image_source(src):
    if not isinstance(src, str):
        return None
    src = src.strip()
    if not src:
        return None
    if src.startswith("data:"):
        comma_index = src.find(",")
        if comma_index < 0:
            return None
        try:
            return io.BytesIO(base64.b64decode(src[comma_index + 1:]))
        except Exception:
            return None
    if os.path.isfile(src):
        return src
    return None

def write_pptx_from_document_data(abs_path: str, file_bytes: bytes) -> bool:
    try:
        content = file_bytes.decode("utf-8")
        data = json.loads(content)
    except Exception:
        return False
    if not isinstance(data, dict):
        return False
    slides = data.get("slides")
    if not isinstance(slides, list):
        return False

    from pptx import Presentation
    from pptx.enum.shapes import MSO_AUTO_SHAPE_TYPE

    prs = Presentation()
    first_slide = slides[0] if slides else {}
    if isinstance(first_slide, dict):
        prs.slide_width = _px_to_emu(first_slide.get("width") or 1280, 1280 * EMU_PER_PX)
        prs.slide_height = _px_to_emu(first_slide.get("height") or 720, 720 * EMU_PER_PX)

    blank_layout = prs.slide_layouts[6]
    for slide_data in slides or [{}]:
        if not isinstance(slide_data, dict):
            continue
        slide = prs.slides.add_slide(blank_layout)
        _apply_fill(slide.background.fill, slide_data.get("backgroundColor"))
        raw_elements = slide_data.get("elements")
        elements = raw_elements if isinstance(raw_elements, list) else []
        ordered_elements = sorted(
            [element for element in elements if isinstance(element, dict)],
            key=lambda item: _to_number(item.get("zIndex", 0), 0),
        )
        for element in ordered_elements:
            element_type = str(element.get("type") or "").lower()
            left = _px_to_emu(element.get("x") or 0)
            top = _px_to_emu(element.get("y") or 0)
            width = _px_to_emu(element.get("width") or 120, 120 * EMU_PER_PX)
            height = _px_to_emu(element.get("height") or 80, 80 * EMU_PER_PX)
            style = element.get("style") if isinstance(element.get("style"), dict) else {}
            if element_type == "image":
                image_source = _decode_image_source(element.get("src"))
                if not image_source:
                    continue
                shape = slide.shapes.add_picture(image_source, left, top, width=width, height=height)
                _apply_line(shape.line, style)
                _apply_rotation(shape, element)
                continue
            if element_type == "shape":
                shape_type = _shape_type_for_element(element, style)
                shape = slide.shapes.add_shape(shape_type, left, top, width, height)
                _apply_fill(shape.fill, style.get("fill") or style.get("backgroundColor"))
                _apply_line(shape.line, style)
                _apply_rotation(shape, element)
                continue
            if element_type == "text" or element.get("text") is not None:
                shape, text_frame = _build_text_shape(slide, element, left, top, width, height, style)
                text = str(element.get("text") or "")
                lines = text.split("\n") if text else [""]
                for index, line_text in enumerate(lines):
                    paragraph = text_frame.paragraphs[0] if index == 0 else text_frame.add_paragraph()
                    run = paragraph.add_run()
                    run.text = line_text
                    _apply_text_style(paragraph, run, style)
                _apply_rotation(shape, element)
                continue
    prs.save(abs_path)
    return True

def extract_text_from_docx(abs_path: str) -> str:
    from docx import Document
    doc = Document(abs_path)
    
    data_stream = ""
    text_runs = []
    paragraphs = []
    
    current_idx = 0
    for p in doc.paragraphs:
        for run in p.runs:
            text = run.text.replace('\r', '').replace('\n', '')
            if not text:
                continue
            
            st = current_idx
            ed = current_idx + len(text)
            
            ts = {}
            if run.bold:
                ts["bl"] = 1
            if run.italic:
                ts["it"] = 1
            if run.font.strike:
                ts["st"] = {"s": 1}
            if run.underline:
                ts["ul"] = {"s": 1}
            if run.font.size:
                ts["fs"] = run.font.size.pt
            if run.font.name:
                ts["ff"] = run.font.name
            if run.font.color and run.font.color.rgb:
                ts["cl"] = {"rgb": f"#{run.font.color.rgb}"}
                
            if ts:
                text_runs.append({
                    "st": st,
                    "ed": ed,
                    "ts": ts
                })
                
            data_stream += text
            current_idx = ed
            
        data_stream += "\r"
        paragraphs.append({"startIndex": current_idx})
        current_idx += 1

    for table in doc.tables:
        for row in table.rows:
            row_cells = []
            for cell in row.cells:
                t = str(getattr(cell, "text", "") or "").strip()
                if t:
                    row_cells.append(t)
            if row_cells:
                text = "\t".join(row_cells)
                data_stream += text + "\r"
                paragraphs.append({"startIndex": current_idx + len(text)})
                current_idx += len(text) + 1
                
    data_stream += "\n"
    section_breaks = [{"startIndex": current_idx}]
    
    doc_data = {
        "id": "word_imported",
        "title": os.path.basename(abs_path),
        "locale": "zhCN",
        "documentStyle": {},
        "body": {
            "dataStream": data_stream,
            "textRuns": text_runs,
            "paragraphs": paragraphs,
            "sectionBreaks": section_breaks
        }
    }
    return json.dumps(doc_data)

def write_docx_from_document_data(abs_path: str, file_bytes: bytes) -> bool:
    try:
        content = file_bytes.decode("utf-8")
        data = json.loads(content)
    except Exception:
        return False
    if not isinstance(data, dict):
        return False
    body = data.get("body")
    if not isinstance(body, dict):
        return False
    data_stream = body.get("dataStream")
    if not isinstance(data_stream, str):
        return False
        
    text_runs = body.get("textRuns", [])
    paragraphs_info = body.get("paragraphs", [])
    
    from docx import Document
    from docx.shared import Pt, RGBColor
    
    doc = Document()
    
    para_ends = []
    if paragraphs_info:
        for p in paragraphs_info:
            idx = p.get("startIndex", -1)
            if idx >= 0:
                para_ends.append(idx)
        para_ends = sorted(para_ends)
    else:
        for i, ch in enumerate(data_stream):
            if ch == '\r':
                para_ends.append(i)
                
    if not para_ends or para_ends[-1] != len(data_stream) - 1:
        para_ends.append(len(data_stream) - 1)
        
    para_ends = sorted(list(set(para_ends)))
    
    current_idx = 0
    has_content = False
    for end_idx in para_ends:
        p = doc.add_paragraph()
        while current_idx < end_idx:
            active_run = None
            next_run_st = end_idx
            
            for tr in text_runs:
                st = tr.get("st", 0)
                ed = tr.get("ed", 0)
                if st <= current_idx < ed:
                    active_run = tr
                    break
                elif current_idx < st < next_run_st:
                    next_run_st = st
                    
            if active_run:
                ed = min(active_run.get("ed", 0), end_idx)
                text_segment = data_stream[current_idx:ed]
                clean_text = text_segment.replace('\r', '').replace('\n', '')
                if clean_text:
                    has_content = True
                    run_obj = p.add_run(clean_text)
                    ts = active_run.get("ts", {})
                    if ts.get("bl") == 1:
                        run_obj.bold = True
                    if ts.get("it") == 1:
                        run_obj.italic = True
                    if ts.get("st"):
                        run_obj.font.strike = True
                    if ts.get("ul"):
                        run_obj.underline = True
                    fs = ts.get("fs")
                    if fs:
                        run_obj.font.size = Pt(fs)
                    ff = ts.get("ff")
                    if ff:
                        run_obj.font.name = ff
                    cl = ts.get("cl", {})
                    rgb_str = cl.get("rgb", "")
                    if rgb_str and rgb_str.startswith("#"):
                        rgb_str = rgb_str.lstrip("#")
                        if len(rgb_str) == 6:
                            try:
                                run_obj.font.color.rgb = RGBColor(int(rgb_str[0:2], 16), int(rgb_str[2:4], 16), int(rgb_str[4:6], 16))
                            except Exception:
                                pass
                current_idx = ed
            else:
                text_segment = data_stream[current_idx:next_run_st]
                clean_text = text_segment.replace('\r', '').replace('\n', '')
                if clean_text:
                    has_content = True
                    p.add_run(clean_text)
                current_idx = next_run_st
                
        current_idx = end_idx + 1
        
    if not has_content and len(doc.paragraphs) == 0:
        doc.add_paragraph("")
        
    doc.save(abs_path)
    return True


_OLE_SIGNATURE = b"\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1"
_OLE_ENDOFCHAIN = 0xFFFFFFFE
_DOC_LID_CODEPAGE = {
    0x0804: "gbk",
    0x0004: "gbk",
    0x0404: "cp950",
    0x0411: "cp932",
    0x0412: "cp949",
    0x0409: "cp1252",
    0x0809: "cp1252",
}


def _ole_chain(start, table):
    out = []
    sid = start
    seen = set()
    while isinstance(sid, int) and sid < _OLE_ENDOFCHAIN and sid not in seen:
        seen.add(sid)
        out.append(sid)
        offset = sid * 4
        if offset + 4 > len(table):
            break
        sid = struct.unpack_from("<I", table, offset)[0]
    return out


def _read_ole_streams(data: bytes):
    if not data.startswith(_OLE_SIGNATURE):
        raise ValueError("不是有效的 doc 文档")
    sector_shift = struct.unpack_from("<H", data, 0x1E)[0]
    sector_size = 1 << sector_shift
    if sector_size not in (512, 4096):
        raise ValueError("不是有效的 doc 文档")
    major = struct.unpack_from("<H", data, 0x1C)[0]
    dir_first = struct.unpack_from("<I", data, 0x30)[0]
    mini_cutoff = struct.unpack_from("<I", data, 0x38)[0] or 4096
    mini_fat_first = struct.unpack_from("<I", data, 0x3C)[0]
    mini_fat_count = struct.unpack_from("<I", data, 0x40)[0]

    def sector_bytes(sid):
        start = (sid + 1) * sector_size
        return data[start:start + sector_size]

    fat_ids = []
    for index in range(109):
        sid = struct.unpack_from("<I", data, 0x4C + index * 4)[0]
        if sid >= _OLE_ENDOFCHAIN:
            break
        fat_ids.append(sid)
    next_difat = struct.unpack_from("<I", data, 0x44)[0]
    difat_count = struct.unpack_from("<I", data, 0x48)[0]
    guard = 0
    while next_difat < _OLE_ENDOFCHAIN and guard < difat_count + 1:
        guard += 1
        block = sector_bytes(next_difat)
        entries = max(sector_size // 4 - 1, 0)
        for index in range(entries):
            sid = struct.unpack_from("<I", block, index * 4)[0]
            if sid >= _OLE_ENDOFCHAIN:
                break
            fat_ids.append(sid)
        next_difat = struct.unpack_from("<I", block, entries * 4)[0] if block else _OLE_ENDOFCHAIN
    fat = b"".join(sector_bytes(sid) for sid in fat_ids)

    def read_sectors(start, size):
        if size <= 0 or start >= _OLE_ENDOFCHAIN:
            return b""
        buf = bytearray()
        for sid in _ole_chain(start, fat):
            buf.extend(sector_bytes(sid))
            if len(buf) >= size:
                break
        return bytes(buf[:size])

    dir_buf = read_sectors(dir_first, len(data))
    entries = []
    root_start = _OLE_ENDOFCHAIN
    root_size = 0
    for offset in range(0, len(dir_buf), 128):
        entry = dir_buf[offset:offset + 128]
        if len(entry) < 128:
            break
        name_len = struct.unpack_from("<H", entry, 64)[0]
        entry_type = entry[66]
        start = struct.unpack_from("<I", entry, 116)[0]
        if major >= 4:
            size = struct.unpack_from("<Q", entry, 120)[0]
        else:
            size = struct.unpack_from("<I", entry, 120)[0]
        if entry_type == 5:
            root_start = start
            root_size = size
        if entry_type != 2 or name_len < 4:
            continue
        name = entry[:name_len - 2].decode("utf-16-le", errors="ignore")
        entries.append((name, start, size))

    mini_fat = b""
    sid = mini_fat_first
    for _ in range(max(mini_fat_count, 0)):
        if sid >= _OLE_ENDOFCHAIN:
            break
        mini_fat += sector_bytes(sid)
        if sid * 4 + 4 > len(fat):
            break
        sid = struct.unpack_from("<I", fat, sid * 4)[0]
    mini_stream = read_sectors(root_start, root_size)

    def read_mini(start, size):
        if size <= 0 or start >= _OLE_ENDOFCHAIN:
            return b""
        buf = bytearray()
        for sid in _ole_chain(start, mini_fat):
            begin = sid * 64
            buf.extend(mini_stream[begin:begin + 64])
            if len(buf) >= size:
                break
        return bytes(buf[:size])

    streams = {}
    for name, start, size in entries:
        if size < mini_cutoff:
            streams[name] = read_mini(start, size)
        else:
            streams[name] = read_sectors(start, size)
    return streams


def _doc_codepage(word_doc: bytes) -> str:
    if len(word_doc) < 8:
        return "cp1252"
    lid = struct.unpack_from("<H", word_doc, 0x06)[0]
    return _DOC_LID_CODEPAGE.get(lid, "cp1252")


def _decode_doc_piece(word_doc: bytes, fc_raw: int, count: int, codepage: str) -> str:
    if count <= 0:
        return ""
    compressed = (fc_raw & 0x40000000) != 0
    offset = (fc_raw & 0x3FFFFFFF) // 2 if compressed else (fc_raw & 0x3FFFFFFF)
    if compressed:
        raw = word_doc[offset:offset + count]
        for encoding in (codepage, "gbk", "cp1252"):
            try:
                return raw.decode(encoding)
            except UnicodeDecodeError:
                continue
        return raw.decode(codepage, errors="replace")
    raw = word_doc[offset:offset + count * 2]
    return raw.decode("utf-16-le", errors="replace")


def _normalize_doc_text(raw: str) -> str:
    lines = []
    current = []
    index = 0
    while index < len(raw):
        char = raw[index]
        if char == "\x07":
            if index + 1 < len(raw) and raw[index + 1] == "\x07":
                lines.append("".join(current).rstrip())
                current = []
                index += 2
                continue
            current.append("\t")
            index += 1
            continue
        if char in ("\r", "\n", "\x0b", "\x0c"):
            lines.append("".join(current).rstrip())
            current = []
            index += 1
            continue
        if ord(char) < 32:
            index += 1
            continue
        current.append(char)
        index += 1
    if current:
        lines.append("".join(current).rstrip())
    while lines and lines[-1] == "":
        lines.pop()
    return "\n".join(lines)


def _plain_text_to_word_json(abs_path: str, text: str) -> str:
    data_stream = ""
    paragraphs = []
    current_idx = 0
    lines = text.split("\n") if text else [""]
    for line in lines:
        data_stream += line
        current_idx += len(line)
        data_stream += "\r"
        paragraphs.append({"startIndex": current_idx})
        current_idx += 1
    data_stream += "\n"
    doc_data = {
        "id": "word_imported",
        "title": os.path.basename(abs_path),
        "locale": "zhCN",
        "documentStyle": {},
        "body": {
            "dataStream": data_stream,
            "textRuns": [],
            "paragraphs": paragraphs,
            "sectionBreaks": [{"startIndex": current_idx}],
        },
    }
    return json.dumps(doc_data)


def _extract_doc_plain_text(word_doc: bytes, table: bytes) -> str:
    if len(word_doc) < 0x20 or struct.unpack_from("<H", word_doc, 0)[0] != 0xA5EC:
        raise ValueError("不是有效的 doc 文档")
    flags = struct.unpack_from("<H", word_doc, 0x0A)[0]
    if flags & 0x0100 or flags & 0x8000:
        raise ValueError("不支持加密的 doc 文档")
    n_fib = struct.unpack_from("<H", word_doc, 2)[0]
    codepage = _doc_codepage(word_doc)
    csw = struct.unpack_from("<H", word_doc, 0x20)[0] if len(word_doc) >= 0x22 else 0
    cslw_off = 0x22 + csw * 2
    if cslw_off + 2 > len(word_doc):
        raise ValueError("不是有效的 doc 文档")
    cslw = struct.unpack_from("<H", word_doc, cslw_off)[0]
    lw_off = cslw_off + 2
    ccp_text = struct.unpack_from("<I", word_doc, lw_off + 12)[0] if lw_off + 16 <= len(word_doc) else 0
    fc_min = struct.unpack_from("<I", word_doc, 0x18)[0]
    fc_mac = struct.unpack_from("<I", word_doc, 0x1C)[0]
    complex_file = (flags & 0x0004) != 0 and n_fib >= 0x00C1
    if not complex_file:
        if n_fib >= 0x00C1:
            raw = word_doc[fc_min:fc_mac].decode("utf-16-le", errors="replace")
        else:
            raw = word_doc[fc_min:fc_min + ccp_text].decode(codepage, errors="replace")
        if ccp_text:
            raw = raw[:ccp_text]
        return _normalize_doc_text(raw)

    cb_off = lw_off + cslw * 4
    if cb_off + 2 > len(word_doc):
        raise ValueError("不是有效的 doc 文档")
    pair_count = struct.unpack_from("<H", word_doc, cb_off)[0]
    if pair_count <= 33:
        raise ValueError("不是有效的 doc 文档")
    fc_clx, lcb_clx = struct.unpack_from("<II", word_doc, cb_off + 2 + 33 * 8)
    if lcb_clx <= 0 or fc_clx + lcb_clx > len(table):
        raise ValueError("不是有效的 doc 文档")
    blob = table[fc_clx:fc_clx + lcb_clx]
    index = 0
    while index < len(blob) and blob[index] == 1:
        if index + 3 > len(blob):
            break
        grp_size = struct.unpack_from("<H", blob, index + 1)[0]
        index += 3 + grp_size
    if index >= len(blob) or blob[index] != 2 or index + 5 > len(blob):
        raise ValueError("不是有效的 doc 文档")
    plc_size = struct.unpack_from("<I", blob, index + 1)[0]
    plc = blob[index + 5:index + 5 + plc_size]
    if len(plc) < 16 or (len(plc) - 4) % 12 != 0:
        raise ValueError("不是有效的 doc 文档")
    piece_count = (len(plc) - 4) // 12
    cps = list(struct.unpack_from("<" + "I" * (piece_count + 1), plc))
    text_limit = ccp_text if ccp_text > 0 else cps[-1] if cps else 0
    parts = []
    for piece in range(piece_count):
        cp_start = cps[piece]
        cp_end = cps[piece + 1]
        if cp_start >= text_limit:
            break
        count = min(cp_end, text_limit) - cp_start
        pcd_off = 4 * (piece_count + 1) + piece * 8
        fc_raw = struct.unpack_from("<I", plc, pcd_off + 2)[0]
        parts.append(_decode_doc_piece(word_doc, fc_raw, count, codepage))
    return _normalize_doc_text("".join(parts))


def extract_text_from_doc(abs_path: str) -> str:
    with open(abs_path, "rb") as rf:
        data = rf.read()
    if data.startswith(b"PK"):
        return extract_text_from_docx(abs_path)
    streams = _read_ole_streams(data)
    word_doc = streams.get("WordDocument") or b""
    flags = struct.unpack_from("<H", word_doc, 0x0A)[0] if len(word_doc) >= 0x0C else 0
    table_name = "1Table" if flags & 0x0200 else "0Table"
    table = streams.get(table_name) or b""
    text = _extract_doc_plain_text(word_doc, table)
    return _plain_text_to_word_json(abs_path, text)


def write_doc_from_document_data(abs_path: str, file_bytes: bytes) -> bool:
    directory = os.path.dirname(abs_path) or "."
    tmp_docx = ""
    tmp_doc = ""
    word = None
    document = None
    com_ready = False
    try:
        fd, tmp_docx = tempfile.mkstemp(suffix=".docx", dir=directory)
        os.close(fd)
        if not write_docx_from_document_data(tmp_docx, file_bytes):
            return False
        fd, tmp_doc = tempfile.mkstemp(suffix=".doc", dir=directory)
        os.close(fd)
        os.remove(tmp_doc)
        import pythoncom
        import win32com.client
        pythoncom.CoInitialize()
        com_ready = True
        word = win32com.client.DispatchEx("Word.Application")
        word.Visible = False
        word.DisplayAlerts = 0
        document = word.Documents.Open(
            os.path.abspath(tmp_docx),
            ConfirmConversions=False,
            ReadOnly=True,
            AddToRecentFiles=False,
        )
        document.SaveAs(os.path.abspath(tmp_doc), FileFormat=0)
        document.Close(False)
        document = None
        word.Quit()
        word = None
        os.replace(tmp_doc, abs_path)
        tmp_doc = ""
        return True
    except Exception as exc:
        print(f"[office] write doc failed: {exc}")
        return False
    finally:
        try:
            if document is not None:
                document.Close(False)
        except Exception:
            pass
        try:
            if word is not None:
                word.Quit()
        except Exception:
            pass
        if com_ready:
            try:
                import pythoncom
                pythoncom.CoUninitialize()
            except Exception:
                pass
        for path in (tmp_docx, tmp_doc):
            if path and os.path.exists(path):
                try:
                    os.remove(path)
                except Exception:
                    pass
