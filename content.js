function extractMainContent() {
  // Priority 1: selected text
  const selection = window.getSelection().toString().trim();
  if (selection.length > 100) {
    return { text: selection, source: 'selection' };
  }

  // Priority 2: semantic article element
  const article = document.querySelector('article');
  if (article && article.innerText.trim().length > 200) {
    return { text: article.innerText.trim(), source: 'article' };
  }

  // Priority 3: common content selectors
  const contentSelectors = [
    '[role="main"]',
    'main',
    '.article-body',
    '.article-content',
    '.article__body',
    '.post-content',
    '.post-body',
    '.entry-content',
    '.story-body',
    '.story-content',
    '.news-body',
    '.content-body',
    '#article-body',
    '#content',
    '.content',
  ];

  for (const selector of contentSelectors) {
    const el = document.querySelector(selector);
    if (el && el.innerText.trim().length > 200) {
      return { text: el.innerText.trim(), source: 'main-content' };
    }
  }

  // Priority 4: largest paragraph cluster
  const paragraphs = Array.from(document.querySelectorAll('p'));
  if (paragraphs.length > 0) {
    const bodyText = paragraphs
      .map((p) => p.innerText.trim())
      .filter((t) => t.length > 40)
      .join('\n\n');
    if (bodyText.length > 200) {
      return { text: bodyText, source: 'paragraphs' };
    }
  }

  // Fallback: body text
  return { text: document.body.innerText.trim(), source: 'body' };
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getPageContent') {
    const { text, source } = extractMainContent();
    sendResponse({
      text,
      source,
      url: window.location.href,
      title: document.title,
      selectedText: window.getSelection().toString().trim(),
    });
  }
  return true;
});
