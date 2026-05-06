/* ================================================================
   异地牵绊 - 留守儿童专属故事机
   纯前端架构：localStorage + Fetch API + Web Speech API
   ================================================================ */

// ========== 默认设置 ==========
var DEFAULTS = {
    apiBaseUrl: 'https://api.deepseek.com',
    apiKey: '',
    apiModel: 'deepseek-chat',
};

// ========== 兴趣标签 ==========
var INTEREST_TAGS = [
    '🦕 恐龙',
    '⚡ 奥特曼',
    '🚀 太空',
    '👸 公主',
    '🐶 小动物',
    '🌊 海洋',
    '✨ 魔法',
    '🚗 汽车',
    '🤖 机器人',
    '🎨 画画',
    '📚 绘本',
    '✏️ 其他',
];

var selectedInterest = '';

// ========== localStorage 封装 ==========
function getSetting(key) {
    try {
        var val = localStorage.getItem('story_app_' + key);
        return val !== null && val !== undefined ? val : DEFAULTS[key];
    } catch (_) {
        return DEFAULTS[key];
    }
}

function setSetting(key, value) {
    try {
        localStorage.setItem('story_app_' + key, value);
    } catch (_) {
        // 无痕浏览模式下可能不可用，静默失败
    }
}

// ========== Toast 通知 ==========
function showToast(msg, type) {
    type = type || 'info';
    var container = document.getElementById('toastContainer');
    var toast = document.createElement('div');
    var colors = {
        success: '#10b981',
        error: '#ef4444',
        info: '#374151',
        warning: '#f59e0b',
    };
    toast.style.cssText =
        'background:' + (colors[type] || colors.info) +
        ';color:#fff;padding:10px 20px;border-radius:999px;font-size:14px;' +
        'box-shadow:0 4px 16px rgba(0,0,0,.12);pointer-events:auto;' +
        'animation:toast-in .3s ease-out;white-space:nowrap;';
    toast.textContent = msg;
    container.appendChild(toast);

    setTimeout(function () {
        toast.style.opacity = '0';
        toast.style.transition = 'opacity .25s';
        setTimeout(function () {
            if (toast.parentNode) toast.parentNode.removeChild(toast);
        }, 250);
    }, 2200);
}

// ========== 渲染兴趣标签 ==========
function renderInterestTags() {
    var container = document.getElementById('interestTags');
    var html = '';
    for (var i = 0; i < INTEREST_TAGS.length; i++) {
        var tag = INTEREST_TAGS[i];
        var value = tag.replace(/^[^\s]+\s/, ''); // 去掉 emoji，保留中文
        var sel = selectedInterest === value;
        var isOther = value === '其他';
        html +=
            '<button type="button" data-value="' + value + '" ' +
            'class="interest-tag px-3.5 py-2 rounded-full text-sm font-medium whitespace-nowrap select-none ' +
            (
                sel
                    ? 'bg-amber-400 text-white shadow-md'
                    : 'bg-amber-50 text-amber-700 hover:bg-amber-100 border border-amber-200 active:bg-amber-200'
            ) +
            '">' + tag + '</button>';
    }
    container.innerHTML = html;

    var buttons = container.querySelectorAll('button');
    for (var j = 0; j < buttons.length; j++) {
        buttons[j].addEventListener('click', function () {
            var v = this.dataset.value;
            var customInput = document.getElementById('customInterest');
            if (v === '其他') {
                selectedInterest = '其他';
                customInput.classList.remove('hidden');
                customInput.focus();
            } else {
                selectedInterest = v;
                customInput.classList.add('hidden');
                customInput.value = '';
            }
            renderInterestTags();
        });
    }
}

// ========== 获取最终兴趣值 ==========
function getFinalInterest() {
    if (selectedInterest === '其他' || !selectedInterest) {
        var custom = document.getElementById('customInterest').value.trim();
        return custom || selectedInterest;
    }
    return selectedInterest;
}

// ========== 收集表单数据 ==========
function getFormData() {
    return {
        childName: document.getElementById('childName').value.trim(),
        childAge: document.getElementById('childAge').value,
        interest: getFinalInterest(),
        parentMessage: document.getElementById('parentMessage').value.trim(),
    };
}

// ========== 表单校验 ==========
function validateForm(d) {
    if (!d.childName) return '请输入宝贝的名字或小名';
    if (!d.childAge) return '请选择宝贝的年龄';
    if (d.interest === '其他') return '请在输入框中填写宝贝喜欢的事物';
    if (!d.interest) return '请选择或输入宝贝喜欢的事物';
    if (!d.parentMessage) return '请输入今天想对宝贝说的话';
    if (d.parentMessage.length < 4) return '想说的话太短了，多写几句吧';
    return null;
}

// ========== 构造 System Prompt ==========
function buildSystemPrompt(d) {
    return (
        '你是一位温暖、慈爱的儿童文学作家，名叫"故事婆婆"。' +
        '你擅长为孩子们创作充满想象力、温暖治愈的睡前童话。' +
        '你的文字像妈妈的怀抱一样柔软，像月光一样温柔。\n\n' +

        '请根据以下小主人公的信息，创作一个专属的睡前故事：\n\n' +
        '- 宝贝的名字：' + d.childName + '\n' +
        '- 宝贝的年龄：' + d.childAge + '岁\n' +
        '- 宝贝最近喜欢：' + d.interest + '\n' +
        '- 爸爸妈妈的心里话：' + d.parentMessage + '\n\n' +

        '写作要求：\n' +
        '1. 故事长度控制在300-500字，节奏舒缓，适合睡前朗读\n' +
        '2. 将宝贝喜欢的元素自然地编织进故事情节，让ta成为故事主角\n' +
        '3. 语言温暖优美，像月光流淌一样自然\n' +
        '4. 故事要有完整情节：小小的冒险 → 温暖的转折 → 安心的归宿\n' +
        '5. 在故事结尾，务必自然地融入爸爸妈妈的嘱托，让叮咛成为最动人的部分\n' +
        '6. 用第二人称"你"来称呼小主人公，增强代入感\n\n' +

        '直接输出故事正文，不要加标题、署名或落款。段落之间空一行。'
    );
}

// ========== 调用大模型 API ==========
function generateStory(d) {
    var baseUrl = getSetting('apiBaseUrl').replace(/\/+$/, '');
    var apiKey = getSetting('apiKey');
    var model = getSetting('apiModel');

    if (!apiKey) {
        var errNoKey = new Error('请先配置 API Key');
        errNoKey.code = 'NO_API_KEY';
        throw errNoKey;
    }

    return fetch(baseUrl + '/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer ' + apiKey,
        },
        body: JSON.stringify({
            model: model,
            messages: [
                { role: 'system', content: buildSystemPrompt(d) },
                { role: 'user', content: '请为' + d.childName + '小朋友创作这个专属睡前故事。' },
            ],
            temperature: 0.9,
            max_tokens: 2000,
        }),
    }).then(function (resp) {
        if (!resp.ok) {
            return resp.json().then(
                function (errBody) {
                    var msg =
                        errBody.error && errBody.error.message
                            ? errBody.error.message
                            : '请求失败 (HTTP ' + resp.status + ')';
                    throw new Error(msg);
                },
                function () {
                    throw new Error('请求失败 (HTTP ' + resp.status + ')');
                }
            );
        }
        return resp.json();
    }).then(function (data) {
        var story =
            data.choices &&
            data.choices[0] &&
            data.choices[0].message &&
            data.choices[0].message.content
                ? data.choices[0].message.content.trim()
                : '';
        if (!story) throw new Error('API 返回了空内容，请稍后重试');
        return story;
    });
}

// ========== HTML 转义 ==========
function escapeHTML(str) {
    var div = document.createElement('div');
    div.appendChild(document.createTextNode(str));
    return div.innerHTML;
}

// ========== 显示故事 ==========
function showStory(text) {
    var card = document.getElementById('storyCard');
    var content = document.getElementById('storyContent');
    var paragraphs = text.split('\n').filter(function (p) { return p.trim(); });
    var html = '';
    for (var i = 0; i < paragraphs.length; i++) {
        html += '<p>' + escapeHTML(paragraphs[i]) + '</p>';
    }
    content.innerHTML = html;
    content.scrollTop = 0;

    VoicePlayer.stop();
    card.classList.remove('hidden');
    document.getElementById('loadingCard').classList.add('hidden');

    // 滚动到故事卡片
    setTimeout(function () {
        card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 150);
}

// ========== 复制故事 ==========
function handleCopy() {
    var text = document.getElementById('storyContent').textContent.trim();
    if (!text) {
        showToast('请先生成故事', 'warning');
        return;
    }

    if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(function () {
            showToast('故事已复制，快去微信发给宝贝吧 💌', 'success');
        }).catch(function () {
            fallbackCopy(text);
        });
    } else {
        fallbackCopy(text);
    }
}

function fallbackCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.style.cssText = 'position:fixed;left:-9999px;top:-9999px;';
    document.body.appendChild(ta);
    ta.select();
    try {
        document.execCommand('copy');
        showToast('故事已复制！', 'success');
    } catch (_) {
        showToast('复制失败，请手动长按选择文字复制', 'error');
    }
    document.body.removeChild(ta);
}

// ========== 语音播放器 ==========
var VoicePlayer = {
    synth: null,
    utterance: null,
    playing: false,
    paused: false,

    init: function () {
        this.synth = window.speechSynthesis;
        if (this.synth) {
            this.synth.getVoices();
            var self = this;
            this.synth.onvoiceschanged = function () {
                self.synth.getVoices();
            };
        }
    },

    getVoice: function () {
        if (!this.synth) return null;
        var voices = this.synth.getVoices();
        if (voices.length === 0) return null;

        // 已知中文女声名称（按优先级排序）
        var femaleNames = [
            'Xiaoxiao',   // Windows 自然女声（推荐）
            'Xiaoyi',     // Windows 自然女声
            'Yaoyao',     // Windows 女声
            'Tingting',   // macOS/iOS 女声
            'Ting-Ting',  // macOS 女声（候选拼写）
            'Sin-ji',     // macOS 粤语女声
        ];

        // 第一轮：匹配已知女声名称的 zh-CN
        for (var n = 0; n < femaleNames.length; n++) {
            for (var i = 0; i < voices.length; i++) {
                if (voices[i].lang === 'zh-CN' && voices[i].name.indexOf(femaleNames[n]) !== -1) {
                    return voices[i];
                }
            }
        }

        // 第二轮：任意 zh-CN 女声（name 含常见女声关键词）
        for (var j = 0; j < voices.length; j++) {
            if (voices[j].lang === 'zh-CN') {
                var name = voices[j].name.toLowerCase();
                if (name.indexOf('female') !== -1 ||
                    name.indexOf('girl') !== -1 ||
                    name.indexOf('woman') !== -1 ||
                    name.indexOf('xia') !== -1 ||
                    name.indexOf('yao') !== -1 ||
                    name.indexOf('ting') !== -1) {
                    return voices[j];
                }
            }
        }

        // 第三轮：任意 zh-CN 语音
        for (var k = 0; k < voices.length; k++) {
            if (voices[k].lang === 'zh-CN') return voices[k];
        }

        // 降级：任意中文语音
        for (var m = 0; m < voices.length; m++) {
            if (voices[m].lang.indexOf('zh') === 0) return voices[m];
        }

        // 最终降级：null → 浏览器默认语音
        return null;
    },

    speak: function (text) {
        if (!this.synth) {
            showToast('您的浏览器不支持语音播放功能', 'error');
            return;
        }
        this.stop();
        this.utterance = new SpeechSynthesisUtterance(text);
        this.utterance.voice = this.getVoice();
        this.utterance.rate = 0.8;
        this.utterance.pitch = 1.15;
        this.utterance.volume = 1;
        this.utterance.lang = 'zh-CN';

        var self = this;
        this.utterance.onstart = function () {
            self.playing = true;
            self.paused = false;
            self.updateBtn();
        };
        this.utterance.onend = function () {
            self.playing = false;
            self.paused = false;
            self.updateBtn();
        };
        this.utterance.onerror = function (e) {
            if (e.error !== 'canceled' && e.error !== 'interrupted') {
                showToast('语音播放出错：' + e.error, 'error');
            }
            self.playing = false;
            self.paused = false;
            self.updateBtn();
        };

        this.synth.speak(this.utterance);
    },

    pause: function () {
        if (this.synth && this.playing && !this.paused) {
            this.synth.pause();
            this.paused = true;
            this.updateBtn();
        }
    },

    resume: function () {
        if (this.synth && this.playing && this.paused) {
            this.synth.resume();
            this.paused = false;
            this.updateBtn();
        }
    },

    stop: function () {
        if (this.synth) this.synth.cancel();
        this.playing = false;
        this.paused = false;
        this.updateBtn();
    },

    updateBtn: function () {
        var icon = document.getElementById('playIcon');
        var label = document.getElementById('playLabel');
        var stopBtn = document.getElementById('stopBtn');
        var playBtn = document.getElementById('playBtn');
        if (!icon || !label) return;

        if (this.playing && !this.paused) {
            // 正在播放
            icon.textContent = '⏸️';
            label.textContent = '暂停';
            playBtn.className =
                'flex-[2] py-3 bg-amber-200 text-amber-800 font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 select-none';
            if (stopBtn) stopBtn.classList.remove('hidden');
        } else if (this.playing && this.paused) {
            // 已暂停
            icon.textContent = '▶️';
            label.textContent = '继续';
            playBtn.className =
                'flex-[2] py-3 bg-amber-100 hover:bg-amber-200 active:bg-amber-300 text-amber-800 font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 select-none';
            if (stopBtn) stopBtn.classList.remove('hidden');
        } else {
            // 停止 / 未播放
            icon.textContent = '▶️';
            label.textContent = '播放故事';
            playBtn.className =
                'flex-[2] py-3 bg-amber-100 hover:bg-amber-200 active:bg-amber-300 text-amber-800 font-medium rounded-xl transition-all flex items-center justify-center gap-1.5 select-none';
            if (stopBtn) stopBtn.classList.add('hidden');
        }
    },
};

// ========== 生成流程 ==========
var isGenerating = false;

function handleGenerate() {
    if (isGenerating) return;

    var data = getFormData();
    var err = validateForm(data);
    if (err) {
        showToast(err, 'warning');
        // 聚焦第一个空字段
        if (!data.childName) document.getElementById('childName').focus();
        else if (!data.childAge) document.getElementById('childAge').focus();
        else if (!data.interest || data.interest === '其他') document.getElementById('customInterest').focus();
        else if (!data.parentMessage) document.getElementById('parentMessage').focus();
        return;
    }

    if (!getSetting('apiKey')) {
        showToast('请先点击右上角 ⚙️ 配置 API Key', 'warning');
        openSettings();
        return;
    }

    isGenerating = true;
    var genBtn = document.getElementById('generateBtn');
    genBtn.disabled = true;
    genBtn.innerHTML = '<span>🌙</span> 正在生成... <span>🌙</span>';

    document.getElementById('loadingCard').classList.remove('hidden');
    document.getElementById('storyCard').classList.add('hidden');
    document.getElementById('loadingCard').scrollIntoView({ behavior: 'smooth', block: 'center' });

    generateStory(data)
        .then(function (story) {
            showStory(story);
            showToast('故事生成成功！✨', 'success');
        })
        .catch(function (e) {
            document.getElementById('loadingCard').classList.add('hidden');
            if (e.code === 'NO_API_KEY') {
                showToast('请先配置 API Key', 'warning');
                openSettings();
            } else {
                showToast('生成失败：' + e.message, 'error');
            }
        })
        .finally(function () {
            isGenerating = false;
            genBtn.disabled = false;
            genBtn.innerHTML = '<span>✨</span> 为宝贝生成专属故事 <span>✨</span>';
        });
}

// ========== 设置弹窗 ==========
function openSettings() {
    document.getElementById('apiBaseUrl').value = getSetting('apiBaseUrl');
    document.getElementById('apiKey').value = getSetting('apiKey');
    document.getElementById('apiModel').value = getSetting('apiModel');
    document.getElementById('settingsModal').classList.remove('hidden');
    document.body.style.overflow = 'hidden';
}

function closeSettings() {
    document.getElementById('settingsModal').classList.add('hidden');
    document.body.style.overflow = '';
}

function saveSettings() {
    var baseUrl = document.getElementById('apiBaseUrl').value.trim();
    var apiKey = document.getElementById('apiKey').value.trim();
    var model = document.getElementById('apiModel').value.trim();
    setSetting('apiBaseUrl', baseUrl || DEFAULTS.apiBaseUrl);
    setSetting('apiKey', apiKey);
    setSetting('apiModel', model || DEFAULTS.apiModel);
    closeSettings();
    showToast('设置已保存 ✅', 'success');
}

// ========== 字符计数 ==========
function updateCharCount() {
    document.getElementById('charCount').textContent =
        document.getElementById('parentMessage').value.length;
}

// ========== 启动 ==========
function init() {
    // 初始化语音引擎
    VoicePlayer.init();

    // 渲染兴趣标签
    renderInterestTags();

    // --- 事件绑定 ---

    // 生成按钮
    document.getElementById('generateBtn').addEventListener('click', handleGenerate);

    // 播放 / 暂停
    document.getElementById('playBtn').addEventListener('click', function () {
        var text = document.getElementById('storyContent').textContent.trim();
        if (!text) {
            showToast('请先生成故事', 'warning');
            return;
        }
        if (VoicePlayer.playing && !VoicePlayer.paused) {
            VoicePlayer.pause();
        } else if (VoicePlayer.playing && VoicePlayer.paused) {
            VoicePlayer.resume();
        } else {
            VoicePlayer.speak(text);
        }
    });

    // 停止播放
    document.getElementById('stopBtn').addEventListener('click', function () {
        VoicePlayer.stop();
    });

    // 复制故事
    document.getElementById('copyBtn').addEventListener('click', handleCopy);

    // 重新生成 → 滚动回生成按钮
    document.getElementById('regenerateBtn').addEventListener('click', function () {
        document.getElementById('generateBtn').scrollIntoView({ behavior: 'smooth', block: 'center' });
    });

    // 设置弹窗
    document.getElementById('settingsBtn').addEventListener('click', openSettings);
    document.getElementById('closeSettingsBtn').addEventListener('click', closeSettings);
    document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
    document.getElementById('settingsModal').addEventListener('click', function (e) {
        if (e.target === this) closeSettings();
    });

    // Esc 关闭弹窗
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeSettings();
    });

    // 字符计数
    var msgEl = document.getElementById('parentMessage');
    msgEl.addEventListener('input', updateCharCount);
    updateCharCount();

    // 自定义兴趣输入同步
    document.getElementById('customInterest').addEventListener('input', function () {
        var val = this.value.trim();
        selectedInterest = val || '其他';
    });

    // Ctrl+Enter 快捷生成
    document.addEventListener('keydown', function (e) {
        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            handleGenerate();
        }
    });

    // --- 启动日志 ---
    console.log('🌙 异地牵绊 - 留守儿童专属故事机 已就绪');
    if (!getSetting('apiKey')) {
        console.log('💡 提示：点击右上角 ⚙️ 图标配置 API Key 后即可使用');
        console.log('📖 支持的 API：OpenAI、DeepSeek、通义千问、智谱GLM 等');
    }
}

// ========== 执行初始化 ==========
init();
