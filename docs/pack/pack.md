## Python Packaging

`--noconsole` hides the console window
pyinstaller --noconsole main.py

Package into a single file
pyinstaller --onefile main.py

Set `console` to `False` in the `.spec` file
pyinstaller main.spec

Recommended packaging command
pyinstaller --onefile --noconsole main.py
