let searchDebounceTimer = null;
function reloadNotesDebounced(delay = 150) {
  if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
  searchDebounceTimer = setTimeout(() => loadNotes(), delay);
}

// 加载并显示所有笔记
async function loadNotes() {
  const result = await chrome.storage.local.get(['notes']);
  const notes = result.notes || [];
  
  const notesList = document.getElementById('notesList');
  const noteCount = document.getElementById('noteCount');
  
  noteCount.textContent = notes.length;
  // 简洁模式：不显示排序/置顶开关
  if (notes.length === 0) {
    notesList.innerHTML = '<div class="empty-state">还没有笔记,快来记录第一条吧!</div>';
    return;
  }
  
  const queryEl = document.getElementById('searchInput');
  const query = (queryEl ? queryEl.value : '').trim().toLowerCase();
  
  let filtered = query
    ? notes.filter(n => {
        const c = (n.content || '').toLowerCase();
        const t = (n.title || '').toLowerCase();
        const u = (n.url || '').toLowerCase();
        return c.includes(query) || t.includes(query) || u.includes(query);
      })
    : [...notes];
  
  // 默认显示新→旧
  filtered.sort((a, b) => b.timestamp - a.timestamp);
  
  if (filtered.length === 0) {
    notesList.innerHTML = '<div class="empty-state">未找到匹配的笔记</div>';
    return;
  }
  
  notesList.innerHTML = filtered.map((note) => {
    const content = escapeHtml(note.content);
    const highlight = (text) => highlightText(text, query);
    return `
    <div class="note-item" data-key="${note.timestamp}">
      <div class="note-content">${query ? highlight(content) : content}</div>
      <div class="note-meta">
        <span class="note-time">${formatTime(note.timestamp)}</span>
      </div>
      <div class="note-actions" style="justify-content: flex-end;">
        <button class="btn-delete" data-key="${note.timestamp}">删除</button>
      </div>
    </div>`;
  }).join('');
  
  // 绑定事件：删除
  document.querySelectorAll('.btn-delete').forEach(btn => {
    btn.addEventListener('click', async (e) => {
      const key = Number(e.target.dataset.key);
      if (confirm('确定要删除这条笔记吗？')) {
        await deleteNoteByKey(key);
      }
    });
  });
  
  // 无其他按钮绑定（简洁模式）
}

// 保存笔记
async function saveNote() {
  const noteInput = document.getElementById('noteInput');
  const content = noteInput.value.trim();
  
  if (!content) {
    alert('请输入笔记内容');
    return;
  }
  
  // 获取当前标签页信息
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  
  const note = {
    content: content,
    url: tab.url,
    title: tab.title,
    timestamp: Date.now()
  };
  
  // 保存到storage
  const result = await chrome.storage.local.get(['notes']);
  const notes = result.notes || [];
  notes.push(note);
  
  await chrome.storage.local.set({ notes: notes });
  
  // 清空输入框
  noteInput.value = '';
  
  // 重新加载列表
  await loadNotes();
}

// 删除笔记（通过时间戳键）
async function deleteNoteByKey(key) {
  const result = await chrome.storage.local.get(['notes']);
  const notes = result.notes || [];
  const idx = notes.findIndex(n => n.timestamp === key);
  if (idx !== -1) {
    notes.splice(idx, 1);
    await chrome.storage.local.set({ notes });
  }
  await loadNotes();
}

// （已移除编辑/置顶/复制相关功能以保持简洁）

// 高亮匹配文本（基于已转义字符串）
function highlightText(escapedText, query) {
  if (!query) return escapedText;
  const safeQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const reg = new RegExp(safeQuery, 'gi');
  return escapedText.replace(reg, (m) => `<mark>${m}</mark>`);
}

// 导出为 JSON
async function exportNotes() {
  const result = await chrome.storage.local.get(['notes']);
  const notes = result.notes || [];
  const blob = new Blob([JSON.stringify(notes, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const now = new Date();
  const name = `notes-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}.json`;
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// 清空全部
async function clearAllNotes() {
  if (!confirm('确定要清空所有笔记吗？此操作不可恢复')) return;
  await chrome.storage.local.set({ notes: [] });
  await loadNotes();
}

// 工具函数:转义HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

// 工具函数:格式化时间
function formatTime(timestamp) {
  const date = new Date(timestamp);
  const now = new Date();
  const diff = now - date;
  
  if (diff < 60000) return '刚刚';
  if (diff < 3600000) return `${Math.floor(diff / 60000)}分钟前`;
  if (diff < 86400000) return `${Math.floor(diff / 3600000)}小时前`;
  
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');
  
  if (now.getFullYear() === year) {
    return `${month}-${day} ${hour}:${minute}`;
  }
  return `${year}-${month}-${day}`;
}

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  loadNotes();
  
  // 保存按钮
  document.getElementById('saveBtn').addEventListener('click', saveNote);
  
  // 回车保存(Ctrl+Enter)
  document.getElementById('noteInput').addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      saveNote();
    }
  });
  
  // 搜索过滤
  const searchEl = document.getElementById('searchInput');
  if (searchEl) {
    searchEl.addEventListener('input', () => reloadNotesDebounced());
  }
  
  // 导出TXT
  const exportTxtBtn = document.getElementById('exportTxtBtn');
  if (exportTxtBtn) {
    exportTxtBtn.addEventListener('click', exportNotesTxt);
  }
  
  // 无导出/清空/排序/置顶事件绑定（简洁模式）
});

// 导出为 TXT
async function exportNotesTxt() {
  const result = await chrome.storage.local.get(['notes']);
  const notes = result.notes || [];
  const sorted = [...notes].sort((a, b) => b.timestamp - a.timestamp);
  
  const lines = [];
  const now = new Date();
  lines.push(`Quick Note 导出 - ${now.toLocaleString()}`);
  lines.push('');
  if (sorted.length === 0) {
    lines.push('无笔记');
  } else {
    sorted.forEach((n, idx) => {
      const d = new Date(n.timestamp);
      lines.push(`笔记 ${idx + 1}`);
      lines.push(`时间: ${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')} ${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`);
      lines.push('');
    });
  }
  const text = lines.join('\r\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const name = `notes-${now.getFullYear()}${String(now.getMonth()+1).padStart(2,'0')}${String(now.getDate()).padStart(2,'0')}.txt`;
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}