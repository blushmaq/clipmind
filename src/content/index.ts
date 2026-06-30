// Content script — extracts page content when asked by background

interface ExtractedContent {
  title: string;
  text: string;
  url: string;
  favicon: string;
}

function extractPageContent(): ExtractedContent {
  // Get title
  const title = document.title || 'Untitled';

  // Get favicon
  const faviconLink = document.querySelector('link[rel="icon"]') ||
                      document.querySelector('link[rel="shortcut icon"]') ||
                      document.querySelector('link[rel="apple-touch-icon"]');
  const favicon = faviconLink?.getAttribute('href') || '/favicon.ico';

  // Extract main content text — try common article containers first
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
    // Fallback: get body text but try to exclude nav/footer/sidebar
    const body = document.body.cloneNode(true) as HTMLElement;
    // Remove non-content elements
    body.querySelectorAll('nav, footer, header, aside, script, style, noscript, iframe, .ad, .ads, .advertisement, .sidebar, .comments, .comment-section').forEach(el => el.remove());
    text = body.innerText;
  }

  // Clean up text — remove excessive whitespace
  text = text.replace(/\s+/g, ' ').trim();

  // Get URL
  const url = window.location.href;

  return { title, text, url, favicon };
}

// Listen for messages from background/popup
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === 'EXTRACT_CONTENT') {
    try {
      const content = extractPageContent();
      sendResponse(content);
    } catch (err) {
      sendResponse({ error: String(err) });
    }
    return true;
  }
});
