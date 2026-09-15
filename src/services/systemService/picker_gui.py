import tkinter as tk
from PIL import ImageGrab, ImageTk, Image
import sys
import json
import ctypes
import threading
import queue
import time

try:
    ctypes.windll.shcore.SetProcessDpiAwareness(1)
except Exception:
    ctypes.windll.user32.SetProcessDPIAware()

def run_picker_service():
    cmd_queue = queue.Queue()
    
    def stdin_reader():
        for line in sys.stdin:
            if not line:
                break
            cmd_queue.put(line.strip())
    
    reader_thread = threading.Thread(target=stdin_reader, daemon=True)
    reader_thread.start()

    try:
        root = tk.Tk()
        root.withdraw()

        screen_width = 0
        screen_height = 0
        screenshot = None
        tk_screenshot = None
        canvas = None
        bg_image_item = None
        last_grab_ts = 0.0
        pick_active = False
        ignore_click_until_ts = 0.0
        pick_mode = "pos"
        region_rect = None
        region_start = None
        
        h_line = None
        v_line = None
        mag_image_item = None
        mag_border = None
        mag_cross_h = None
        mag_cross_v = None
        text_bg = None
        text_item = None
        
        def on_mouse_move(event):
            nonlocal screen_width, screen_height, screenshot, last_grab_ts
            if not canvas:
                return
            
            x, y = event.x, event.y
            
            if h_line:
                canvas.coords(h_line, 0, y, screen_width, y)
            if v_line:
                canvas.coords(v_line, x, 0, x, screen_height)

            mag_size = 120
            mag_zoom = 2
            half_mag = mag_size // 2

            coord_text = f"({x}, {y})"
            text_w = 80
            text_h = 25

            label_x = x + 60
            label_y = y + 40
            if label_x > screen_width - 60:
                label_x = x - 60
            if label_y > screen_height - 40:
                label_y = y - 40

            if text_item:
                canvas.coords(text_item, label_x, label_y)
                canvas.itemconfig(text_item, text=coord_text)
            if text_bg:
                canvas.coords(
                    text_bg,
                    label_x - text_w // 2,
                    label_y - text_h // 2,
                    label_x + text_w // 2,
                    label_y + text_h // 2,
                )

            tk_region = None
            if screenshot:
                crop_w = mag_size // mag_zoom
                crop_h = mag_size // mag_zoom

                left = max(0, min(screenshot.width - crop_w, x - crop_w // 2))
                top = max(0, min(screenshot.height - crop_h, y - crop_h // 2))

                region = screenshot.crop((left, top, left + crop_w, top + crop_h))
                region = region.resize((mag_size, mag_size), Image.Resampling.NEAREST)

                tk_region = ImageTk.PhotoImage(region)
                canvas.tk_region = tk_region

            offset_x = 20
            offset_y = 20
            mag_x = x + offset_x + half_mag
            mag_y = y + offset_y + half_mag

            if x > screen_width - mag_size - 40:
                mag_x = x - offset_x - half_mag
            if y > screen_height - mag_size - 60:
                mag_y = y - offset_y - half_mag

            if mag_image_item:
                canvas.coords(mag_image_item, mag_x, mag_y)
                if tk_region is not None:
                    canvas.itemconfig(mag_image_item, image=tk_region)

            if mag_border:
                canvas.coords(
                    mag_border,
                    mag_x - half_mag,
                    mag_y - half_mag,
                    mag_x + half_mag,
                    mag_y + half_mag,
                )
            if mag_cross_h:
                canvas.coords(mag_cross_h, mag_x - half_mag, mag_y, mag_x + half_mag, mag_y)
            if mag_cross_v:
                canvas.coords(mag_cross_v, mag_x, mag_y - half_mag, mag_x, mag_y + half_mag)

            for item in [mag_image_item, mag_border, mag_cross_h, mag_cross_v, text_bg, text_item]:
                if item:
                    canvas.tag_raise(item)

        def on_click(event):
            nonlocal pick_mode
            if pick_mode != "pos":
                return
            if time.time() < ignore_click_until_ts:
                return
            result = {"x": event.x, "y": event.y}
            print(json.dumps(result), flush=True)
            finish_pick()

        def on_pick_color(event):
            nonlocal pick_mode, screenshot
            if pick_mode != "color":
                return
            if time.time() < ignore_click_until_ts:
                return
            try:
                if screenshot is not None:
                    pixel = screenshot.getpixel((event.x, event.y))
                else:
                    region = ImageGrab.grab(
                        bbox=(event.x, event.y, event.x + 1, event.y + 1),
                        all_screens=True,
                    )
                    pixel = region.getpixel((0, 0))
            except Exception:
                return
            try:
                r, g, b = int(pixel[0]), int(pixel[1]), int(pixel[2])
            except Exception:
                return
            color_hex = f"#{r:02X}{g:02X}{b:02X}"
            print(json.dumps({"color": color_hex}), flush=True)
            finish_pick()

        def on_region_press(event):
            nonlocal region_rect, region_start
            if time.time() < ignore_click_until_ts:
                return
            if not canvas:
                return
            on_mouse_move(event)
            region_start = (event.x, event.y)
            if region_rect:
                try:
                    canvas.delete(region_rect)
                except Exception:
                    pass
            region_rect = canvas.create_rectangle(
                event.x,
                event.y,
                event.x,
                event.y,
                outline="#52c41a",
                width=2,
            )

        def on_region_drag(event):
            nonlocal region_rect, region_start
            if not canvas or not region_rect or not region_start:
                return
            on_mouse_move(event)
            x1, y1 = region_start
            canvas.coords(region_rect, x1, y1, event.x, event.y)

        def on_region_release(event):
            nonlocal region_start
            if time.time() < ignore_click_until_ts:
                return
            if not region_start:
                return
            x1, y1 = region_start
            x2, y2 = event.x, event.y
            x = min(x1, x2)
            y = min(y1, y2)
            w = abs(x2 - x1)
            h = abs(y2 - y1)
            result = {"x": x, "y": y, "w": w, "h": h}
            try:
                if screenshot is not None and w > 0 and h > 0:
                    import base64
                    import io

                    crop = screenshot.crop((x, y, x + w, y + h))
                    buf = io.BytesIO()
                    crop.save(buf, format="PNG")
                    result["imageBase64"] = base64.b64encode(buf.getvalue()).decode("ascii")
            except Exception:
                pass
            print(json.dumps(result), flush=True)
            finish_pick()

        def on_escape(event):
            print(json.dumps(None), flush=True)
            finish_pick()
            
        def finish_pick():
            nonlocal canvas, screenshot, tk_screenshot, bg_image_item, pick_active, ignore_click_until_ts
            nonlocal region_rect, region_start
            try:
                root.attributes("-topmost", False)
            except Exception:
                pass
            try:
                root.overrideredirect(False)
            except Exception:
                pass
            root.withdraw()
            screenshot = None
            tk_screenshot = None
            bg_image_item = None
            pick_active = False
            ignore_click_until_ts = 0.0
            region_rect = None
            region_start = None
            if canvas:
                canvas.destroy()
                canvas = None

        def start_pick(mode: str):
            nonlocal screen_width, screen_height, screenshot, tk_screenshot, canvas, bg_image_item
            nonlocal h_line, v_line, mag_image_item, mag_border, mag_cross_h, mag_cross_v, text_bg, text_item
            nonlocal pick_active, ignore_click_until_ts
            nonlocal pick_mode, region_rect, region_start

            if pick_active:
                return
            pick_active = True
            pick_mode = mode
            ignore_click_until_ts = time.time() + 0.5
            region_rect = None
            region_start = None
            
            root.overrideredirect(True)
            root.geometry(f"{root.winfo_screenwidth()}x{root.winfo_screenheight()}+0+0")
            root.attributes("-topmost", True)
            root.attributes("-alpha", 1.0)
            
            screen_width = root.winfo_screenwidth()
            screen_height = root.winfo_screenheight()

            screenshot = None
            tk_screenshot = None
            bg_image_item = None

            canvas = tk.Canvas(
                root,
                width=screen_width,
                height=screen_height,
                highlightthickness=0,
                cursor="crosshair",
                bg="black",
            )
            canvas.pack(fill="both", expand=True)

            h_line = canvas.create_line(0, 0, screen_width, 0, fill="#0099FF", width=1)
            v_line = canvas.create_line(0, 0, 0, screen_height, fill="#0099FF", width=1)
            
            mag_image_item = canvas.create_image(0, 0, anchor="center")
            mag_border = canvas.create_rectangle(0, 0, 0, 0, outline="#CCCCCC", width=1)
            mag_cross_h = canvas.create_line(0, 0, 0, 0, fill="#0099FF", width=1)
            mag_cross_v = canvas.create_line(0, 0, 0, 0, fill="#0099FF", width=1)
            
            text_bg = canvas.create_rectangle(0, 0, 0, 0, fill="#333333", outline="")
            text_item = canvas.create_text(0, 0, text="", fill="white", font=("Arial", 10), anchor="center")
            
            canvas.bind("<Motion>", on_mouse_move)
            if pick_mode == "pos":
                canvas.bind("<Button-1>", on_click)
            elif pick_mode == "color":
                canvas.bind("<Button-1>", on_pick_color)
            else:
                canvas.bind("<ButtonPress-1>", on_region_press)
                canvas.bind("<B1-Motion>", on_region_drag)
                canvas.bind("<ButtonRelease-1>", on_region_release)
            root.bind("<Escape>", on_escape)
            
            root.update()

            try:
                time.sleep(0.25)
                img = ImageGrab.grab(all_screens=True)
                if img.width != screen_width or img.height != screen_height:
                    img = img.resize((screen_width, screen_height), Image.Resampling.LANCZOS)
                screenshot = img
                tk_screenshot = ImageTk.PhotoImage(screenshot)
                canvas.tk_screenshot = tk_screenshot
                if bg_image_item is None:
                    bg_image_item = canvas.create_image(0, 0, image=tk_screenshot, anchor="nw")
                    canvas.tag_lower(bg_image_item)
                else:
                    canvas.itemconfig(bg_image_item, image=tk_screenshot)
            except Exception:
                pass

            root.deiconify()
            root.lift()
            root.focus_force()

        def check_queue():
            try:
                msg = cmd_queue.get_nowait()
                if msg == "PICK":
                    try:
                        start_pick("pos")
                    except Exception as e:
                        try:
                            # Send error as json
                            print(json.dumps({"error": str(e)}), flush=True)
                        except Exception:
                            pass
                        try:
                            finish_pick()
                        except Exception:
                            pass
                elif msg == "REGION":
                    try:
                        start_pick("region")
                    except Exception as e:
                        try:
                            print(json.dumps({"error": str(e)}), flush=True)
                        except Exception:
                            pass
                        try:
                            finish_pick()
                        except Exception:
                            pass
                elif msg == "COLOR":
                    try:
                        start_pick("color")
                    except Exception as e:
                        try:
                            print(json.dumps({"error": str(e)}), flush=True)
                        except Exception:
                            pass
                        try:
                            finish_pick()
                        except Exception:
                            pass
                elif msg == "EXIT":
                    root.quit()
            except queue.Empty:
                pass
            except Exception as e:
                pass
            finally:
                root.after(50, check_queue)

        root.after(50, check_queue)
        root.mainloop()
        
    except Exception as e:
        sys.stderr.write(f"Error: {e}\n")
        sys.exit(1)

if __name__ == "__main__":
    run_picker_service()
