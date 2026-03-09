# B站视频字幕提取插件 (Bilibili Subtitle Exporter for NotebookLM)

## 🌟 简介 (Introduction)

这是一个专为 **NotebookLM** 优化的 Bilibili (B站) 视频字幕提取 Chrome/Edge 浏览器扩展。
它可以一键将 B 站视频的内置 CC 字幕提取为纯净的 `.txt` 文本格式，极大方便了用户将 B 站的长视频内容作为资料库导入到 Google NotebookLM 或其他 AI 知识库中。

更强大的是，**当遇到没有官方字幕的视频时，本插件支持直接抓取网页原生音频，并调用兼容 OpenAI 格式的第三方 AI 语音识别大模型（如免费的 SiliconFlow 硅基流动）强制进行源音频的语音转文字（STT）处理！**

## ✨ 核心功能
* **一键提取内置字幕：** 极速下载带视频标题信息的精准 TXT 文本。
* **智能链接识别：** 支持直接粘贴完整的网页链接或输入 BV 号。
* **AI 强行提取 (新功能!)：** 无字幕视频克星。抓取 B 站原生音频流，发送给远端 AI 模型快速识别，智能断句，输出纯净文本。
* **NotebookLM 专属排版：** 自动在文本最前加上【视频标题】、【创作者】、【BV号】，没有冗余时间戳，彻底优化 NotebookLM 阅读理解效果。

## 📦 如何安装与使用

### 安装方法
1. 下载此仓库的完整代码文件夹（或者 `git clone`）。
2. 打开浏览器的扩展管理页面：
   - Chrome 用户请输入：`chrome://extensions/`
   - Edge 用户请输入：`edge://extensions/`
3. 在页面左侧（或右上角）开启 **开发者模式 (Developer mode)**。
4. 点击 **加载已解压的扩展程序 (Load unpacked)**。
5. 选择本代码存放的文件夹即可完成安装。

### 使用内置字幕提取
1. 在浏览器右上角点击打开“B站字幕提取器”插件。
2. 输入你想提取的视频 BV 号，或直接粘贴视频链接。
3. 点击 **提取/AI生成并下载**。
4. 字幕将以纯文本的 TXT 格式自动下载到您的电脑。

### ⚙️ 使用 AI 强制提取 (针对无字幕视频)
1. 点击插件右上角的齿轮 `⚙️` 图标打开大模型设置。
2. 填入第三方 AI 接口配置（如未修改，默认推荐为极速且免费的 SiliconFlow）：
   - **API 基础地址：** `https://api.siliconflow.cn/v1/audio/transcriptions`
   - **API Key：** 去 [SiliconFlow](https://cloud.siliconflow.cn/i/your-invite-link) 注册并获取。
   - **模型名称：** 默认 `FunAudioLLM/SenseVoiceSmall` （对中文识别极好）。
3. 保存设置，输入**无内置字幕**的 BV 号点击提取，稍等片刻（音频正在抓取并发送至AI识别），即刻获得完美文案！

## 🛠️ 技术实现
- **Manifest V3:** 符合 Chrome 扩展最新规范。
- **Declarative Net Request:** 用于在底层修改请求的 `Referer` 头，绕过 B 站音视频 CDNs 防盗链限制，直接在浏览器端实现原声截获提取。
- **Vanila JS & CSS:** 纯原生编写，零多余依赖，极简极速。
- **Web APIs:** 使用 `fetch` 和 `Blob` 等操作实现纯网页端的音频拦截、跨域 AI 大模型中继流转。

## 📜 许可证 (License)

MIT License. 欢迎随时 Fork 和提 PR！
