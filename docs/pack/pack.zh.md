## py 打包

--noconsole 可以去掉控制台
pyinstaller --noconsole main.py

打包成一个文件
pyinstaller --onefile main.py

.spec 文件中的 console 设置为 False
pyinstaller main.spec

推荐打包方式
pyinstaller --onefile --noconsole main.py
