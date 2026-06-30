// Background service worker — handles clip creation, context menu, messaging

import { saveClip, type Clip } from '../storage/db';
import { summarizeContent, getAIConfig } from '../ai/summarizer';

// Create context menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'clipmind-clip',
    title: 'ClipMind: Save & Summarize this page',
    contexts: ['page', 'link'],
  });
});

// Handle context menu click
chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'clipmind-clip' && tab?.id) {
    handleClipPage(tab);
  }
});

// Handle messages from popup and content script
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'CLIP_CURRENT_PAGE') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) handleClipPage(tabs[0]);
    });
    sendResponse({ status: 'started' });
    return true;
  }

  if (message.type === 'EXTRACT_CONTENT') {
    // Forward to content script in the active tab
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]?.id) {
        chrome.tabs.sendMessage(tabs[0].id, { type: 'EXTRACT_CONTENT' }, (response) => {
          sendResponse(response);
        });
      } else {
        sendResponse({ error: 'No active tab' });
      }
    });
    return true; // async response
  }
});

async function handleClipPage(tab: chrome.tabs.Tab): Promise<void> {
  try {
    // Send message to content script to extract page content
    chrome.tabs.sendMessage(tab.id!, { type: 'EXTRACT_CONTENT' }, async (response) => {
      if (chrome.runtime.lastError || !response) {
        // Content script might not be loaded — try injecting
        console.error('Content script error:', chrome.runtime.lastError);
        showBadge('ERR', '#ef4444');
        return;
      }

      if (response.error) {
        showBadge('ERR', '#ef4444');
        return;
      }

      // Show "processing" badge
      showBadge('...', '#f59e0b');

      const { title, text, url, favicon } = response;

      // Get AI config
      const config = await getAIConfig();
      if (!config) {
        showBadge('KEY', '#ef4444');
        // Open settings page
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
          favicon: favicon || '',
          createdAt: Date.now(),
        };

        // Save to IndexedDB
        await saveClip(clip);

        // Show success badge
        showBadge('✓', '#22c55e');

        // Notify popup if it's open
        chrome.runtime.sendMessage({ type: 'CLIP_SAVED', clip }).catch(() => {
          // Popup might not be open — that's fine
        });
      } catch (err) {
        console.error('AI summary error:', err);
        showBadge('AI!', '#ef4444');
      }
    });
  } catch (err) {
    console.error('Clip error:', err);
    showBadge('ERR', '#ef4444');
  }
}

function showBadge(text: string, color: string): void {
  chrome.action.setBadgeText({ text });
  chrome.action.setBadgeBackgroundColor({ color });
  // Clear badge after 3 seconds
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, 3000);
}
