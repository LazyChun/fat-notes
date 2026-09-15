import sys
import json
import os

def main():
    try:
        # Read input from stdin
        # Use utf-8 explicitly for stdin reading if possible, but sys.stdin in text mode depends on env.
        # We assume the caller sets encoding correctly.
        input_str = sys.stdin.read()
        if not input_str:
            print(json.dumps({"success": False, "error": "No input provided"}))
            return

        data = json.loads(input_str)
        text = data.get("text")
        sys_params = data.get("sys_params") or {}
        audio_file_path = data.get("audio_file_path")
        auto_play = data.get("auto_play", True)

        try:
            import pyttsx3
        except ImportError:
             print(json.dumps({"success": False, "error": "pyttsx3 module not found"}))
             return

        engine = pyttsx3.init()

        # Apply params
        if "rate" in sys_params:
            try:
                engine.setProperty("rate", int(sys_params["rate"]))
            except: pass
        if "volume" in sys_params:
            try:
                engine.setProperty("volume", float(sys_params["volume"]))
            except: pass
        if "voice" in sys_params:
            try:
                engine.setProperty("voice", sys_params["voice"])
            except: pass

        if audio_file_path:
            dirname = os.path.dirname(audio_file_path)
            if dirname:
                os.makedirs(dirname, exist_ok=True)
            engine.save_to_file(text, audio_file_path)

        if auto_play:
            engine.say(text)

        engine.runAndWait()
        
        # Cleanup
        try:
            engine.stop()
        except: pass

        if audio_file_path and not os.path.exists(audio_file_path):
             print(json.dumps({"success": False, "error": "Audio file generation failed"}))
             return

        print(json.dumps({"success": True}))

    except Exception as e:
        print(json.dumps({"success": False, "error": str(e)}))

if __name__ == "__main__":
    main()
