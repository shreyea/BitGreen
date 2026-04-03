const logAiEvent = () => {
  const platform = window.location.hostname.replace('www.', '');
  const isMini = document.body.innerText.includes("mini");
  const weight = isMini ? 0.1 : 0.3;

  try {
    chrome.runtime.sendMessage({ 
      type: "AI_PROMPT_DETECTED", 
      platform: platform,
      carbonEstimate: weight 
    });
  } catch (e) {
    // Silently fail if context is invalidated until refresh
  }
};

window.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) setTimeout(logAiEvent, 1000);
});

document.addEventListener('click', (e) => {
  if (e.target.closest('button[aria-label*="Send"], button[data-testid*="send"]')) {
    setTimeout(logAiEvent, 1000);
  }
});

// BitGreen Auditor: DOM Complexity Scanner
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.type === "RUN_DOM_AUDIT") {
    console.log("[BitGreen] Audit requested...");
    
    // Count all elements on the page
    const nodes = document.getElementsByTagName('*').length;
    
    // Calculate a score: 100% is perfect, drops as nodes increase
    // A "heavy" site usually has > 2000 nodes
    const ecoScore = Math.max(5, 100 - Math.floor(nodes / 30));
    
    sendResponse({ 
      nodeCount: nodes, 
      ecoScore: ecoScore 
    });
  }
  return true; // Critical for keeping the connection open
});

function getDepth(obj) {
  let depth = 0;
  if (obj.children) {
    for (let i = 0; i < obj.children.length; i++) {
      depth = Math.max(depth, getDepth(obj.children[i]));
    }
  }
  return 1 + depth;
}