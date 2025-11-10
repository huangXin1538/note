// 监听来自background的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'openQuickNote') {
    showQuickNoteModal();
  }
});

// 显示快速笔记浮层
function showQuickNoteModal() {
  // 如果已存在,先移除
  const existing = document.getElementById('quick-note-modal');
  if (existing) {
    existing.remove();
    return;
  }
  
  // 创建浮层
  const modal = document.createElement('div');
  modal.id = 'quick-note-modal';
  modal.innerHTML = `
    <div class="quick-note-overlay">
      <div class="quick-note-container">
        <div class="quick-note-header">
          <span>📝 快速笔记</span>
          <button class="quick-note-close">✕</button>
        </div>
        <textarea class="quick-note-textarea" placeholder="记录想法...&#10;按 Ctrl+Enter 保存" autofocus></textarea>
        <div class="quick-note-footer">
          <span class="quick-note-url">${document.title}</span>
          <button class="quick-note-save">保存 (Ctrl+Enter)</button>
        </div>
      </div>
    </div>
  `;
  
  document.body.appendChild(modal);
  
  // 自动聚焦
  const textarea = modal.querySelector('.quick-note-textarea');
  textarea.focus();
  
  // 绑定事件
  modal.querySelector('.quick-note-close').addEventListener('click', () => {
    modal.remove();
  });
  
  modal.querySelector('.quick-note-save').addEventListener('click', () => {
    saveQuickNote(textarea.value);
  });
  
  textarea.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') {
      saveQuickNote(textarea.value);
    }
    if (e.key === 'Escape') {
      modal.remove();
    }
  });
  
  // 点击遮罩关闭
  modal.querySelector('.quick-note-overlay').addEventListener('click', (e) => {
    if (e.target.classList.contains('quick-note-overlay')) {
      modal.remove();
    }
  });
}

// 保存笔记
async function saveQuickNote(content) {
  if (!content.trim()) {
    alert('请输入笔记内容');
    return;
  }
  
  const note = {
    content: content.trim(),
    url: window.location.href,
    title: document.title,
    timestamp: Date.now()
  };
  
  // 保存到storage
  chrome.storage.local.get(['notes'], (result) => {
    const notes = result.notes || [];
    notes.push(note);
    chrome.storage.local.set({ notes: notes }, () => {
      // 显示成功提示
      showToast('✓ 笔记已保存');
      document.getElementById('quick-note-modal').remove();
    });
  });
}

// 显示toast提示
function showToast(message) {
  const toast = document.createElement('div');
  toast.className = 'quick-note-toast';
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => toast.classList.add('show'), 10);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 2000);
}