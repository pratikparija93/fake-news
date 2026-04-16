const apiKeyInput = document.getElementById('apiKeyInput');
const saveBtn = document.getElementById('saveBtn');
const statusMsg = document.getElementById('statusMsg');

function showStatus(message, type) {
  statusMsg.textContent = (type === 'success' ? '✓ ' : '✗ ') + message;
  statusMsg.className = `status-msg ${type}`;
  statusMsg.style.display = 'flex';
  setTimeout(() => { statusMsg.style.display = 'none'; }, 3000);
}

chrome.storage.sync.get(['apiKey'], (result) => {
  if (result.apiKey) {
    apiKeyInput.value = result.apiKey;
  }
});

saveBtn.addEventListener('click', () => {
  const key = apiKeyInput.value.trim();

  if (!key) {
    showStatus('Please enter an API key.', 'error');
    return;
  }

  if (!key.startsWith('sk-ant-')) {
    showStatus('Invalid key format. Anthropic keys start with "sk-ant-".', 'error');
    return;
  }

  chrome.storage.sync.set({ apiKey: key }, () => {
    showStatus('API key saved successfully!', 'success');
  });
});

apiKeyInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') saveBtn.click();
});
