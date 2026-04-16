let pageContent = null;

// ── View management ──────────────────────────────────────────────────────────

function showView(viewId) {
  ['mainView', 'loadingView', 'errorView', 'resultsView'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.style.display = id === viewId ? '' : 'none';
  });
}

function showError(msg) {
  document.getElementById('errorMsg').textContent = msg;
  showView('errorView');
}

// ── Tab switching ────────────────────────────────────────────────────────────

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.panel').forEach((p) => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`panel-${btn.dataset.tab}`).classList.add('active');
  });
});

// ── Load page content ────────────────────────────────────────────────────────

async function loadPageContent() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab || !tab.url || tab.url.startsWith('chrome://') || tab.url.startsWith('edge://') || tab.url.startsWith('about:')) {
      document.getElementById('pageTitle').textContent = 'Cannot analyze this page';
      document.getElementById('pageUrl').textContent = 'System pages are not supported';
      document.getElementById('previewText').textContent = 'Use the "Paste Text" tab to analyze content manually.';
      document.getElementById('analyzePage').disabled = true;
      return;
    }

    document.getElementById('pageTitle').textContent = tab.title || 'Loading...';
    document.getElementById('pageUrl').textContent = tab.url;

    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageContent' });
    pageContent = response;

    document.getElementById('previewText').textContent =
      response.text.slice(0, 300) + (response.text.length > 300 ? '...' : '');

    const badgeMap = {
      selection: 'Selected text',
      article: 'Article',
      'main-content': 'Main content',
      paragraphs: 'Paragraphs',
      body: 'Full page',
    };
    document.getElementById('previewBadge').textContent = badgeMap[response.source] || response.source;
  } catch {
    document.getElementById('pageTitle').textContent = 'Unable to read page';
    document.getElementById('previewText').textContent =
      'Could not extract content. Try the "Paste Text" tab.';
    document.getElementById('analyzePage').disabled = true;
  }
}

// ── Analyze ──────────────────────────────────────────────────────────────────

async function runAnalysis(text) {
  if (!text || text.trim().length < 30) {
    showError('Not enough text to analyze. Please provide at least a sentence or two.');
    return;
  }

  showView('loadingView');

  const response = await chrome.runtime.sendMessage({ action: 'analyzeNews', text });

  if (response.error) {
    showError(response.error);
    return;
  }

  renderResults(response.analysis);
}

document.getElementById('analyzePage').addEventListener('click', async () => {
  if (!pageContent?.text) {
    showError('No page content found. Try the "Paste Text" tab.');
    return;
  }
  await runAnalysis(pageContent.text);
});

document.getElementById('analyzePaste').addEventListener('click', async () => {
  const text = document.getElementById('pasteInput').value.trim();
  await runAnalysis(text);
});

// ── Render results ───────────────────────────────────────────────────────────

function renderResults(analysis) {
  const { verdict, confidence, summary, red_flags, credibility_factors, recommendation } = analysis;

  // Verdict card
  const card = document.getElementById('verdictCard');
  card.className = 'verdict-card ' + verdict.toLowerCase();

  const icons = { REAL: '✅', FAKE: '❌', UNCERTAIN: '⚠️' };
  document.getElementById('verdictIcon').textContent = icons[verdict] || '❓';
  document.getElementById('verdictLabel').textContent = verdict;

  // Confidence bar
  const pct = Math.min(100, Math.max(0, confidence));
  document.getElementById('confidenceBar').style.width = `${pct}%`;
  document.getElementById('confidencePct').textContent = `${pct}%`;

  // Summary
  document.getElementById('summaryText').textContent = summary;

  // Red flags
  const flagsCard = document.getElementById('redFlagsCard');
  const flagsList = document.getElementById('redFlagsList');
  if (red_flags && red_flags.length > 0) {
    flagsList.innerHTML = red_flags.map((f) => `<li>${escapeHtml(f)}</li>`).join('');
    flagsCard.style.display = '';
  } else {
    flagsCard.style.display = 'none';
  }

  // Credibility factors
  const credCard = document.getElementById('credibilityCard');
  const credList = document.getElementById('credibilityList');
  if (credibility_factors && credibility_factors.length > 0) {
    credList.innerHTML = credibility_factors.map((f) => `<li>${escapeHtml(f)}</li>`).join('');
    credCard.style.display = '';
  } else {
    credCard.style.display = 'none';
  }

  // Recommendation
  document.getElementById('recommendationText').textContent = recommendation;

  showView('resultsView');
}

function escapeHtml(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── Navigation ───────────────────────────────────────────────────────────────

document.getElementById('analyzeAgainBtn').addEventListener('click', () => showView('mainView'));
document.getElementById('errorBack').addEventListener('click', () => showView('mainView'));

document.getElementById('settingsBtn').addEventListener('click', () => {
  chrome.runtime.openOptionsPage();
});

// ── Init ─────────────────────────────────────────────────────────────────────

loadPageContent();
showView('mainView');
