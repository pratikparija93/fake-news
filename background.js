const CLAUDE_API_URL = 'https://api.anthropic.com/v1/messages';
const MODEL = 'claude-sonnet-4-6';

const SYSTEM_PROMPT = `You are an expert fact-checker and media literacy analyst with deep knowledge of journalistic standards, logical fallacies, and common misinformation tactics.

Analyze the provided news content and determine its credibility. Consider:
- Source credibility and attribution
- Factual accuracy and internal consistency
- Emotional manipulation, sensationalism, or clickbait tactics
- Logical coherence and evidence quality
- Missing context, selective framing, or cherry-picked data
- Common misinformation patterns: conspiracy theories, false equivalence, misleading statistics

Respond ONLY with a valid JSON object using this exact structure:
{
  "verdict": "REAL" | "FAKE" | "UNCERTAIN",
  "confidence": <integer 0-100>,
  "summary": "<2-3 sentence explanation of your verdict>",
  "red_flags": ["<specific concern>"],
  "credibility_factors": ["<positive factor>"],
  "recommendation": "<actionable advice for the reader>"
}

Verdict definitions:
- REAL: Content is credible, well-supported, and consistent with known facts
- FAKE: Content contains clear misinformation, fabrications, or deliberate deception
- UNCERTAIN: Insufficient context to determine; independent verification recommended`;

async function analyzeNews(text, apiKey) {
  const truncatedText = text.slice(0, 4000);

  const response = await fetch(CLAUDE_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'anthropic-beta': 'prompt-caching-2024-07-31',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: 1024,
      system: [
        {
          type: 'text',
          text: SYSTEM_PROMPT,
          cache_control: { type: 'ephemeral' },
        },
      ],
      messages: [
        {
          role: 'user',
          content: `Analyze this news content for credibility:\n\n${truncatedText}`,
        },
      ],
    }),
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `API error: ${response.status}`);
  }

  const data = await response.json();
  const content = data.content[0].text;

  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) throw new Error('Invalid response format from AI');

  return JSON.parse(jsonMatch[0]);
}

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'analyzeNews') {
    chrome.storage.sync.get(['apiKey'], async (result) => {
      if (!result.apiKey) {
        sendResponse({
          error: 'API key not configured. Click the ⚙️ settings icon to add your Anthropic API key.',
        });
        return;
      }

      try {
        const analysis = await analyzeNews(request.text, result.apiKey);
        sendResponse({ success: true, analysis });
      } catch (error) {
        sendResponse({ error: error.message });
      }
    });
    return true; // Keep message channel open for async response
  }
});
