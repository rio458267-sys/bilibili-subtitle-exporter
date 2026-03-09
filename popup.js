document.addEventListener('DOMContentLoaded', async () => {
    const extractBtn = document.getElementById('extract-btn');
    const bvidInput = document.getElementById('bvid');
    const messageDiv = document.getElementById('message');
    const loader = document.getElementById('loader');
    const btnText = extractBtn.querySelector('span');

    // UI Elements for Settings
    const settingsToggle = document.getElementById('settings-toggle');
    const settingsPanel = document.getElementById('settings-panel');
    const apiUrlInput = document.getElementById('api-url');
    const apiKeyInput = document.getElementById('api-key');
    const apiModelInput = document.getElementById('api-model');
    const saveSettingsBtn = document.getElementById('save-settings');

    // Load Settings
    chrome.storage.local.get(['apiUrl', 'apiKey', 'apiModel'], (result) => {
        if (result.apiUrl) apiUrlInput.value = result.apiUrl;
        if (result.apiKey) apiKeyInput.value = result.apiKey;
        if (result.apiModel) apiModelInput.value = result.apiModel;
    });

    // Toggle Settings Panel
    settingsToggle.addEventListener('click', () => {
        settingsPanel.style.display = settingsPanel.style.display === 'none' ? 'block' : 'none';
    });

    // Save Settings
    saveSettingsBtn.addEventListener('click', () => {
        chrome.storage.local.set({
            apiUrl: apiUrlInput.value.trim(),
            apiKey: apiKeyInput.value.trim(),
            apiModel: apiModelInput.value.trim()
        }, () => {
            showMessage('🚀 AI 设置保存成功！', false);
            setTimeout(() => { settingsPanel.style.display = 'none'; messageDiv.textContent = ''; }, 1500);
        });
    });

    function showMessage(text, type = 'error') {
        messageDiv.textContent = text;
        messageDiv.className = `message ${type}`;
    }

    function setLoading(isLoading, text = '提取并下载文本') {
        extractBtn.disabled = isLoading;
        loader.style.display = isLoading ? 'block' : 'none';
        btnText.textContent = isLoading ? text : '提取/AI生成并下载';
    }

    // 下载文本文档
    function downloadText(title, author, bvid, textArray) {
        let textContent = `【视频标题】${title}\n【创作者】${author}\n【BV号】${bvid}\n\n`;
        textContent += textArray.join('\n');

        const blob = new Blob([textContent], { type: 'text/plain;charset=utf-8' });
        const blobUrl = URL.createObjectURL(blob);
        const filename = `${title.replace(/[\/\\:*?"<>|]/g, "_")}_字幕.txt`;

        chrome.downloads.download({
            url: blobUrl,
            filename: filename,
            saveAs: false
        }, () => {
            if (chrome.runtime.lastError) {
                const a = document.createElement('a');
                a.href = blobUrl;
                a.download = filename;
                a.click();
            }
            URL.revokeObjectURL(blobUrl);
            showMessage('✅ 提取成功！TXT文件已下载至本地', 'success');
            setLoading(false);
        });
    }

    // AI 强制提取完整流程
    async function extractAiAudio(bvid, cid, title, author) {
        setLoading(true, '⚙️ AI提取: 准备网络请求...');
        const apiKey = apiKeyInput.value.trim();
        const apiUrl = apiUrlInput.value.trim();
        const modelName = apiModelInput.value.trim();

        if (!apiKey) {
            settingsPanel.style.display = 'block';
            throw new Error("⚠️ 请先在上方配置 API Key");
        }

        try {
            // 1. 获取视频媒体流地址 (DASH)
            setLoading(true, '⚙️ AI提取: 获取音轨地址...');
            // fnval=16 请求 DASH 格式
            const playUrlRes = await fetch(`https://api.bilibili.com/x/player/playurl?fnval=16&bvid=${bvid}&cid=${cid}`);
            const playData = await playUrlRes.json();

            if (playData.code !== 0 || !playData.data.dash || !playData.data.dash.audio) {
                throw new Error("无法获取视频音频流信息");
            }

            // 选择码率最低的音频流（通常数组最后面，体积最小，适合AI识别）
            const audios = playData.data.dash.audio;
            // 按带宽排序，取最小的
            audios.sort((a, b) => a.bandwidth - b.bandwidth);
            const targetAudioUrl = audios[0].baseUrl;

            // 2. 下载音频文件 ArrayBuffer
            // (依赖 rules.json 的 declarativeNetRequest 修改 Referer)
            setLoading(true, '⚙️ AI提取: 正在缓冲原生音频(可能需要几秒)...');
            const audioRes = await fetch(targetAudioUrl);
            const audioBuffer = await audioRes.arrayBuffer();

            // 检查大小，有些 API 对文件有 25MB 限制
            if (audioBuffer.byteLength > 25 * 1024 * 1024) {
                showMessage("⚠️ 警告：音频文件超过25MB，部分 API 可能会拒绝请求", 'warn');
            }

            // 转换为 Blob
            const audioBlob = new Blob([audioBuffer], { type: 'audio/mp4' });

            // 3. 构建 FormData 调用 AI API
            setLoading(true, '⚙️ AI提取: 正在把音频发给AI进行识别(最耗时)...');
            const formData = new FormData();
            formData.append('file', audioBlob, 'audio.m4a');
            formData.append('model', modelName);
            // formData.append('response_format', 'json');

            const aiRes = await fetch(apiUrl, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${apiKey}`
                },
                body: formData
            });

            if (!aiRes.ok) {
                const errorData = await aiRes.json().catch(() => ({}));
                throw new Error(`AI 请求失败 [HTTP ${aiRes.status}]: ${errorData.error?.message || '未知API错误'}`);
            }

            const aiData = await aiRes.json();

            if (!aiData.text) {
                throw new Error("AI 返回成功，但文本内容为空");
            }

            // 简单将大段文字按句号或者长度切分段落优化阅读（SiliconFlow部分模型返回的是一整段字符串）
            const rawText = aiData.text;
            let finalLines = [];
            // 把文字按标点断句稍微分行，提高 NotebookLM 解析可读性
            const sentences = rawText.match(/[^。？！.?!]+[。？！.?!]*/g);
            if (sentences && sentences.length > 0) {
                finalLines = sentences.map(s => s.trim()).filter(s => s);
            } else {
                finalLines = [rawText];
            }

            downloadText(title, author + " (AI提取)", bvid, finalLines);

        } catch (error) {
            showMessage(error.message, 'error');
            setLoading(false);
        }
    }

    extractBtn.addEventListener('click', async () => {
        let bvid = bvidInput.value.trim();
        if (!bvid) {
            showMessage('请填写BV号或视频链接', 'error');
            return;
        }

        const bvidMatch = bvid.match(/(BV[1-9A-HJ-NP-Za-km-z]+)/i);
        if (bvidMatch) {
            bvid = bvidMatch[1];
            bvidInput.value = bvid;
        } else {
            showMessage('无法识别出有效的 B 站 BV 号', 'error');
            return;
        }

        setLoading(true, '正在提取视频信息...');
        showMessage('');

        try {
            // 1. 调用 B 站 API 获取视频基本信息
            const infoUrl = `https://api.bilibili.com/x/web-interface/view?bvid=${bvid}`;
            const infoRes = await fetch(infoUrl);
            const infoData = await infoRes.json();

            if (infoData.code !== 0) {
                throw new Error(`获取失败: ${infoData.message || '视频不存在或已失效'}`);
            }

            const title = infoData.data.title;
            const author = infoData.data.owner.name;
            const cid = infoData.data.cid; // AI提取音频的时候需要cid

            // 2. 检查现成的字幕信息
            const subtitleList = infoData.data.subtitle?.list;

            if (subtitleList && subtitleList.length > 0) {
                // 有官方/AI字幕，走正常提取流程
                setLoading(true, '找到内置字幕，正在下载...');
                let subUrl = subtitleList[0].subtitle_url;
                if (subUrl.startsWith('//')) {
                    subUrl = 'https:' + subUrl;
                }
                const subRes = await fetch(subUrl);
                const subData = await subRes.json();
                if (!subData.body || subData.body.length === 0) {
                    throw new Error("解析内置字幕为空");
                }
                const lines = subData.body.map(item => item.content);
                downloadText(title, author, bvid, lines);
            } else {
                // 没有字幕，走 AI 提取流程
                showMessage('⚠️ 未找到视频内置字幕！正在尝试调用AI强行识别音频...', 'warn');
                await extractAiAudio(bvid, cid, title, author);
            }

        } catch (error) {
            showMessage(error.message, 'error');
            setLoading(false);
        }
    });
});
