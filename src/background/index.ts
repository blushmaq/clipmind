// Background service worker — handles clip creation, context menu, messaging
// Uses chrome.scripting.executeScript with activeTab — NO broad host permissions

import { saveClip, type Clip } from '../storage/db';
import { summarizeContent, getAIConfig } from '../ai/summarizer';

// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'clipmind-clip',
    title: 'ClipMind: Save & Summarize this page',
    contexts: ['page'],
  });
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'clipmind-clip' && tab?.id) {
    handleClipPage(tab);
  }
});

// Handle messages from popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'CLIP_CURRENT_PAGE') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        handleClipPage(tabs[0]);
      }
    });
    sendResponse({ status: 'started' });
    return true;
  }
});

// Function that gets injected into the page via chrome.scripting.executeScript
// This runs in the page's context, extracting content on demand
function extractPageContent() {
  const title = document.title || 'Untitled';

  const faviconLink = document.querySelector('link[rel="icon"]') ||
                      document.querySelector('link[rel="shortcut icon"]') ||
                      document.querySelector('link[rel="apple-touch-icon"]');
  const favicon = faviconLink?.getAttribute('href') || '';

  const article = document.querySelector('article') ||
                  document.querySelector('main') ||
                  document.querySelector('[role="main"]') ||
                  document.querySelector('.post-content') ||
                  document.querySelector('.article-content') ||
                  document.querySelector('#content');

  let text = '';
  if (article) {
    text = article.innerText;
  } else {
    const body = document.body.cloneNode(true);
    body.querySelectorAll('nav, footer, header, aside, script, style, noscript, iframe, .ad, .ads, .advertisement, .sidebar, .comments, .comment-section').forEach(el => el.remove());
    text = body.innerText;
  }

  text = text.replace(/\s+/g, ' ').trim();

  return { title, text, url: window.location.href, favicon };
}

async function handleClipPage(tab: chrome.tabs.Tab): Promise<void> {
  try {
    // Inject the extraction function into the active tab
    // This uses activeTab permission — no host_permissions needed
    const [result] = await chrome.scripting.executeScript({
      target: { tabId: tab.id! },
      func: extractPageContent,
    });

    if (!result || !result.result) {
      showBadge('ERR', '#ef4444');
      return;
    }

    const { title, text, url, favicon } = result.result;

    // Show "processing" badge
    showBadge('...', '#f59e0b');

    // Resolve favicon to absolute URL
    let faviconUrl = favicon;
    if (faviconUrl && !faviconUrl.startsWith('http')) {
      try {
        faviconUrl = new URL(favicon, url).href;
      } catch {
        faviconUrl = '';
      }
    }

    // Get AI config
    const config = await getAIConfig();
    if (!config) {
      showBadge('KEY', '#ef4444');
      chrome.runtime.openOptionsPage();
      return;
    }

    try {
      // Generate AI summary
      const aiResult = await summarizeContent(text, title, config);

      // Create clip object
      const clip: Clip = {
        id: crypto.randomUUID(),
        url: url,
        title: title,
        summary: aiResult.summary,
        tags: aiResult.tags,
        content: text.slice(0, 5000),
        highlights: [],
        favicon: faviconUrl,
        createdAt: Date.now(),
      };

      // Save to IndexedDB
      await saveClip(clip);

      // Show success badge
      showBadge('✓', '#22c55e');

      // Notify popup if it's open
      chrome.runtime.sendMessage({ type: 'CLIP_SAVED', clip }).catch(() => {});
    } catch (err) {
      console.error('AI summary error:', err);
      showBadge('AI!', '#ef4444');
    }
  } catch (err) {
    console.error('Clip error:', err);
    showBadge('ERR', '#ef4444');
  }
}

function showBadge(text: string, color: string): void {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, 3000);
}
