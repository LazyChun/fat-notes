import io
import zlib

from PIL import Image

# A4 页面（单位：磅）。宽图用横向，高图用纵向
_A4_PORTRAIT = (595.28, 841.89)
_A4_LANDSCAPE = (841.89, 595.28)
_MARGIN_PT = 28.0
# 截图像素按这个密度原样贴上页面：不放大，也不缩小
_DPI = 300
_MAX_PAGES = 80


def _px(pt: float) -> int:
    return max(1, int(round(pt * _DPI / 72.0)))


def _flatten_rgb(image: Image.Image) -> Image.Image:
    if image.mode == "RGB":
        return image
    rgba = image.convert("RGBA")
    background = Image.new("RGB", rgba.size, (255, 255, 255))
    alpha = rgba.getchannel("A")
    background.paste(rgba, mask=alpha)
    return background


def _encode_image(image: Image.Image) -> bytes:
    """无损压进 PDF。截图里的文字和细线不能走 JPEG。"""
    return zlib.compress(image.tobytes(), 6)


def _pdf_from_pages(page_size: tuple, placements: list) -> bytes:
    """一页 A4 上贴一张原始分辨率的图片，不先栅格化成低清页面。"""
    page_w_pt, page_h_pt = page_size
    count = len(placements)
    objects = [b""] * (2 + count * 3)

    def set_obj(num: int, body: bytes):
        objects[num - 1] = body

    kid_refs = " ".join(f"{3 + index * 3} 0 R" for index in range(count))
    set_obj(1, b"<< /Type /Catalog /Pages 2 0 R >>")
    set_obj(2, f"<< /Type /Pages /Count {count} /Kids [{kid_refs}] >>".encode())

    for index, (payload, width, height, draw_w_pt, draw_h_pt) in enumerate(placements):
        page_id = 3 + index * 3
        content_id = page_id + 1
        image_id = page_id + 2
        x_pt = _MARGIN_PT
        y_pt = page_h_pt - _MARGIN_PT - draw_h_pt
        set_obj(
            page_id,
            (
                f"<< /Type /Page /Parent 2 0 R "
                f"/MediaBox [0 0 {page_w_pt:.2f} {page_h_pt:.2f}] "
                f"/Contents {content_id} 0 R "
                f"/Resources << /XObject << /Im0 {image_id} 0 R >> >> >>"
            ).encode(),
        )
        stream = (
            f"q\n{draw_w_pt:.2f} 0 0 {draw_h_pt:.2f} {x_pt:.2f} {y_pt:.2f} cm\n/Im0 Do\nQ\n"
        ).encode()
        set_obj(
            content_id,
            f"<< /Length {len(stream)} >>\nstream\n".encode() + stream + b"endstream",
        )
        set_obj(
            image_id,
            (
                f"<< /Type /XObject /Subtype /Image /Width {width} /Height {height} "
                f"/ColorSpace /DeviceRGB /BitsPerComponent 8 /Interpolate true "
                f"/Filter /FlateDecode /Length {len(payload)} >>\nstream\n"
            ).encode()
            + payload
            + b"\nendstream",
        )

    out = io.BytesIO()
    out.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for index, body in enumerate(objects, start=1):
        offsets.append(out.tell())
        out.write(f"{index} 0 obj\n".encode())
        out.write(body)
        out.write(b"\nendobj\n")
    xref = out.tell()
    total = len(objects) + 1
    out.write(f"xref\n0 {total}\n".encode())
    out.write(b"0000000000 65535 f \n")
    for offset in offsets[1:]:
        out.write(f"{offset:010d} 00000 n \n".encode())
    out.write(
        f"trailer\n<< /Size {total} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()
    )
    return out.getvalue()


def png_bytes_to_pdf(image_bytes: bytes) -> bytes:
    """按截图原始像素贴进 A4。一页放不下时横向、纵向分页，不缩放。"""
    if not image_bytes:
        raise ValueError("empty")
    # 整页截图可能超过 Pillow 默认像素上限，这里只在本次解码时放开
    previous_limit = Image.MAX_IMAGE_PIXELS
    Image.MAX_IMAGE_PIXELS = None
    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.load()
        image = _flatten_rgb(image)
    finally:
        Image.MAX_IMAGE_PIXELS = previous_limit
    if image.width <= 0 or image.height <= 0:
        raise ValueError("empty")

    landscape = image.width > image.height
    page_w_pt, page_h_pt = _A4_LANDSCAPE if landscape else _A4_PORTRAIT
    tile_w = _px(page_w_pt - _MARGIN_PT * 2)
    tile_h = _px(page_h_pt - _MARGIN_PT * 2)
    if tile_w <= 0 or tile_h <= 0:
        raise ValueError("empty")

    placements = []
    top = 0
    while top < image.height:
        bottom = min(image.height, top + tile_h)
        left = 0
        while left < image.width:
            if len(placements) >= _MAX_PAGES:
                raise ValueError("too many pages")
            right = min(image.width, left + tile_w)
            crop = image.crop((left, top, right, bottom))
            draw_w_pt = crop.width * 72.0 / _DPI
            draw_h_pt = crop.height * 72.0 / _DPI
            placements.append(
                (_encode_image(crop), crop.width, crop.height, draw_w_pt, draw_h_pt)
            )
            left = right
        top = bottom

    if not placements:
        raise ValueError("empty")
    return _pdf_from_pages((page_w_pt, page_h_pt), placements)
