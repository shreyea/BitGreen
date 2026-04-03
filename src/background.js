import { co2 } from '@tgwf/co2';
const sw_luck = new co2({ model: '1byte' });

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({ totalBytes: 0, totalCo2: 0, aiPrompts: 0, queryHistory: [], llmStats: {} });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === "AI_PROMPT_DETECTED") {
    chrome.storage.local.get(['totalCo2', 'aiPrompts', 'llmStats'], (data) => {
      const site = message.platform;
      const stats = data.llmStats || {};
      stats[site] = (stats[site] || 0) + 1;

      chrome.storage.local.set({ 
        totalCo2: (data.totalCo2 || 0) + message.carbonEstimate, 
        aiPrompts: (data.aiPrompts || 0) + 1,
        llmStats: stats
      }, () => sendResponse({ success: true }));
    });
    return true; 
  }
});

chrome.webRequest.onCompleted.addListener((details) => {
  const contentLength = details.responseHeaders.find(h => h.name.toLowerCase() === 'content-length');
  if (contentLength) {
    const bytes = parseInt(contentLength.value, 10);
    const carbon = sw_luck.perByte(bytes);
    chrome.storage.local.get(['totalBytes', 'totalCo2'], (data) => {
      chrome.storage.local.set({ totalBytes: (data.totalBytes || 0) + bytes, totalCo2: (data.totalCo2 || 0) + carbon });
    });
  }
}, { urls: ["<all_urls>"] }, ["responseHeaders"]);