let activeTab = 'video';
let chatHistory = [];
let galleryItems = JSON.parse(localStorage.getItem('indos_gallery') || '[]');

function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.nav-tab').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  document.querySelectorAll('.tab-section').forEach(sec => {
    sec.classList.toggle('hidden', sec.id !== `section-${tab}`);
  });
  if (tab === 'gallery') renderGallery();
}

function toggleCustomModel(selectEl, inputId) {
  const inputEl = document.getElementById(inputId);
  inputEl.classList.toggle('hidden', selectEl.value !== 'custom');
}

function getSelectedModel(selectId, customInputId) {
  const sel = document.getElementById(selectId).value;
  if (sel === 'custom') {
    return document.getElementById(customInputId).value.trim();
  }
  return sel;
}

function getSavedApiKey() {
  return localStorage.getItem('indos_custom_key') || '';
}

function openSettings() {
  document.getElementById('settingsKeyInput').value = getSavedApiKey();
  document.getElementById('settingsModal').classList.add('open');
}

function closeSettings() {
  document.getElementById('settingsModal').classList.remove('open');
}

function saveSettings() {
  const val = document.getElementById('settingsKeyInput').value.trim();
  if (val) {
    localStorage.setItem('indos_custom_key', val);
  } else {
    localStorage.removeItem('indos_custom_key');
  }
  closeSettings();
  updateKeyIndicator();
}

function updateKeyIndicator() {
  const hasLocal = Boolean(getSavedApiKey());
  document.getElementById('keyStatusLabel').textContent = hasLocal
    ? 'Key: Browser Saved'
    : 'Key: Vercel Env';
}

function extractMediaUrl(data) {
  if (!data) return null;
  if (typeof data.url === 'string') return data.url;
  if (typeof data.video_url === 'string') return data.video_url;
  if (Array.isArray(data.data) && data.data[0]?.url) return data.data[0].url;
  if (Array.isArray(data.output) && typeof data.output[0] === 'string') return data.output[0];
  if (data.output?.url) return data.output.url;
  return null;
}

function saveToGallery(item) {
  galleryItems.unshift({ ...item, createdAt: new Date().toLocaleString() });
  if (galleryItems.length > 30) galleryItems = galleryItems.slice(0, 30);
  localStorage.setItem('indos_gallery', JSON.stringify(galleryItems));
}

// VIDEO GENERATION
async function generateVideo() {
  const prompt = document.getElementById('videoPrompt').value.trim();
  const model = getSelectedModel('videoModel', 'videoCustomModel');
  const aspectRatio = document.getElementById('videoRatio').value;
  const duration = document.getElementById('videoDuration').value;

  if (!prompt) return alert('Please enter a video prompt.');
  if (!model) return alert('Please specify a model ID.');

  const btn = document.getElementById('videoBtn');
  const stage = document.getElementById('videoStage');
  const status = document.getElementById('videoStatus');
  const dlBtn = document.getElementById('videoDownload');

  btn.disabled = true;
  dlBtn.classList.add('hidden');
  status.textContent = `Generating with ${model}...`;
  stage.innerHTML = `<div><div class="spinner"></div><p style="color:var(--muted)">Creating your video... This may take 15–45 seconds.</p></div>`;

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'video',
        model,
        prompt,
        options: { aspectRatio, duration },
        customKey: getSavedApiKey()
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Video generation failed');

    const mediaUrl = extractMediaUrl(data);
    if (mediaUrl) {
      stage.innerHTML = `<video src="${mediaUrl}" controls autoplay loop></video>`;
      dlBtn.href = mediaUrl;
      dlBtn.classList.remove('hidden');
      status.textContent = `Completed (${model})`;
      saveToGallery({ type: 'video', url: mediaUrl, prompt, model });
    } else {
      stage.innerHTML = `<div style="text-align:left;max-width:100%;overflow:auto"><p style="color:var(--primary);margin-bottom:8px;">Response received (check if async job ID):</p><pre style="font-size:0.8rem;color:var(--muted)">${JSON.stringify(data, null, 2)}</pre></div>`;
      status.textContent = 'Job submitted / response received';
    }
  } catch (err) {
    stage.innerHTML = `<p style="color:#f87171">${err.message}</p>`;
    status.textContent = 'Failed';
  } finally {
    btn.disabled = false;
  }
}

// IMAGE GENERATION
async function generateImage() {
  const prompt = document.getElementById('imagePrompt').value.trim();
  const model = getSelectedModel('imageModel', 'imageCustomModel');
  const size = document.getElementById('imageSize').value;

  if (!prompt) return alert('Please enter an image prompt.');
  if (!model) return alert('Please specify a model ID.');

  const btn = document.getElementById('imageBtn');
  const stage = document.getElementById('imageStage');
  const status = document.getElementById('imageStatus');
  const dlBtn = document.getElementById('imageDownload');

  btn.disabled = true;
  dlBtn.classList.add('hidden');
  status.textContent = `Generating with ${model}...`;
  stage.innerHTML = `<div><div class="spinner"></div><p style="color:var(--muted)">Rendering high-res image...</p></div>`;

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'image',
        model,
        prompt,
        options: { size },
        customKey: getSavedApiKey()
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Image generation failed');

    const mediaUrl = extractMediaUrl(data);
    if (mediaUrl) {
      stage.innerHTML = `<img src="${mediaUrl}" alt="Generated image" />`;
      dlBtn.href = mediaUrl;
      dlBtn.classList.remove('hidden');
      status.textContent = `Completed (${model})`;
      saveToGallery({ type: 'image', url: mediaUrl, prompt, model });
    } else if (data?.data?.[0]?.b64_json) {
      const b64Url = `data:image/png;base64,${data.data[0].b64_json}`;
      stage.innerHTML = `<img src="${b64Url}" alt="Generated image" />`;
      dlBtn.href = b64Url;
      dlBtn.classList.remove('hidden');
      status.textContent = `Completed (${model})`;
      saveToGallery({ type: 'image', url: b64Url, prompt, model });
    } else {
      stage.innerHTML = `<pre style="font-size:0.8rem;color:var(--muted);text-align:left">${JSON.stringify(data, null, 2)}</pre>`;
      status.textContent = 'Response received';
    }
  } catch (err) {
    stage.innerHTML = `<p style="color:#f87171">${err.message}</p>`;
    status.textContent = 'Failed';
  } finally {
    btn.disabled = false;
  }
}

// CHAT ASSISTANT
async function sendChat() {
  const input = document.getElementById('chatInput');
  const text = input.value.trim();
  const model = getSelectedModel('chatModel', 'chatCustomModel');
  if (!text) return;

  input.value = '';
  chatHistory.push({ role: 'user', content: text });
  renderChat();

  const btn = document.getElementById('chatBtn');
  btn.disabled = true;

  try {
    const res = await fetch('/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        type: 'chat',
        model,
        messages: chatHistory,
        customKey: getSavedApiKey()
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Chat request failed');

    const reply = data?.choices?.[0]?.message?.content || JSON.stringify(data);
    chatHistory.push({ role: 'assistant', content: reply });
  } catch (err) {
    chatHistory.push({ role: 'assistant', content: `Error: ${err.message}` });
  } finally {
    btn.disabled = false;
    renderChat();
  }
}

function clearChat() {
  chatHistory = [];
  renderChat();
}

function renderChat() {
  const box = document.getElementById('chatBox');
  if (chatHistory.length === 0) {
    box.innerHTML = `<div style="color:var(--muted);text-align:center;margin:auto;">Start a conversation with Sarvam-105B, Llama 4, or Qwen 3.8 Flash.</div>`;
    return;
  }
  box.innerHTML = chatHistory.map(m =>
    `<div class="msg ${m.role}">${escapeHtml(m.content)}</div>`
  ).join('');
  box.scrollTop = box.scrollHeight;
}

function escapeHtml(str) {
  return str.replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

// GALLERY
function renderGallery() {
  const grid = document.getElementById('galleryGrid');
  if (galleryItems.length === 0) {
    grid.innerHTML = `<p style="color:var(--muted)">No creations saved yet. Generate a video or image to see it here.</p>`;
    return;
  }
  grid.innerHTML = galleryItems.map(item => `
    <div class="gallery-card">
      ${item.type === 'video'
        ? `<video src="${item.url}" controls muted></video>`
        : `<img src="${item.url}" alt="Creation" />`}
      <div class="gallery-meta">
        <strong style="font-size:0.8rem;color:var(--primary)">${item.model}</strong>
        <p>${escapeHtml(item.prompt)}</p>
        <a href="${item.url}" download target="_blank" class="btn-secondary" style="justify-content:center">Download</a>
      </div>
    </div>
  `).join('');
}

function clearGallery() {
  galleryItems = [];
  localStorage.removeItem('indos_gallery');
  renderGallery();
}

updateKeyIndicator();
