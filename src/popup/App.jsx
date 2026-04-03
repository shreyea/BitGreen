import { useEffect, useState } from 'react';
import { getEnvironmentalStory, DAILY_LIMIT } from './utils';

function App() {
  const [stats, setStats] = useState({ totalBytes: 0, totalCo2: 0, aiPrompts: 0, llmStats: {}, tabCount: 0 });
  const [audit, setAudit] = useState(null);
  const [isAuditing, setIsAuditing] = useState(false);

  const sync = () => {
    chrome.storage.local.get(null, (res) => {
      chrome.tabs.query({}, (tabs) => {
        setStats({
          totalBytes: res.totalBytes || 0,
          totalCo2: res.totalCo2 || 0,
          aiPrompts: res.aiPrompts || 0,
          llmStats: res.llmStats || {},
          tabCount: tabs.length
        });
      });
    });
  };

  useEffect(() => {
    sync();
    chrome.storage.onChanged.addListener(sync);
    return () => chrome.storage.onChanged.removeListener(sync);
  }, []);

  const runAudit = () => {
    setIsAuditing(true);
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (!tabs[0]) return;
      chrome.tabs.sendMessage(tabs[0].id, { type: "RUN_DOM_AUDIT" }, (res) => {
        if (res) setAudit(res);
        setIsAuditing(false);
      });
    });
  };

  const percentage = Math.min((stats.totalCo2 / DAILY_LIMIT) * 100, 100);
  const stories = getEnvironmentalStory(stats.totalCo2, stats.aiPrompts);
  const isOverLimit = stats.totalCo2 > DAILY_LIMIT;

  return (
    <div style={{ 
      width: '300px', padding: '16px', background: '#050505', color: '#ffffff', 
      fontFamily: '"Segoe UI", Roboto, Helvetica, Arial, sans-serif', borderRadius: '12px', border: '1px solid rgba(255,255,255,0.06)' 
    }}>
      
      {/* Header */}
      <div style={{ 
        textAlign: 'center', 
        marginBottom: '14px', 
        paddingBottom: '10px', 
        borderBottom: '1px solid rgba(0,255,136,0.15)'
      }}>
        <h1 style={{ 
          fontSize: '1.3rem', 
          fontWeight: '800', 
          margin: '0',
          background: 'linear-gradient(135deg, #00ff88, #00cc66)',
          WebkitBackgroundClip: 'text',
          WebkitTextFillColor: 'transparent',
          letterSpacing: '1px'
        }}>
          BitGreen
        </h1>
        <p style={{ 
          fontSize: '0.55rem', 
          color: '#999', 
          margin: '4px 0 0 0',
          letterSpacing: '0.5px'
        }}>
          DIGITAL LOAD AUDITOR
        </p>
      </div>
      
      {/* 1. SMART ADVICE: PHANTOM LOAD */}
      {stats.tabCount > 10 && (
        <div style={{ background: '#410b0b', borderLeft: '3px solid #ff4444', padding: '10px', marginBottom: '16px', borderRadius: '4px' }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 'bold', color: '#ff6b6b' }}>PHANTOM LOAD DETECTED</div>
          <p style={{ margin: '3px 0 0', fontSize: '0.65rem', opacity: 0.9, lineHeight: '1.4' }}>
            <strong>{stats.tabCount} tabs</strong> are draining CPU cycles. Close unused sessions to reduce background emission.
          </p>
        </div>
      )}

      {/* 2. SERIOUS CARBON LOAD */}
      <section style={{ marginBottom: '16px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '6px' }}>
          <span style={{ fontSize: '0.7rem', fontWeight: '600', color: '#aaa', letterSpacing: '0.5px' }}>TOTAL CARBON FOOTPRINT</span>
          <span style={{ fontSize: '1.4rem', fontWeight: '800', color: isOverLimit ? '#ff4444' : '#00ff88' }}>
            {stats.totalCo2.toFixed(3)}<span style={{ fontSize: '0.8rem' }}>g</span>
          </span>
        </div>
        <div style={{ height: '6px', background: '#1a1a1a', borderRadius: '3px', overflow: 'hidden' }}>
          <div style={{ 
            width: `${percentage}%`, height: '100%', 
            background: isOverLimit ? 'linear-gradient(90deg, #ff4444, #880000)' : 'linear-gradient(90deg, #00ff88, #008844)',
            transition: 'width 1s cubic-bezier(0.4, 0, 0.2, 1)' 
          }} />
        </div>
      </section>

      {/* 3. IMPACT CARDS (HIGH VISIBILITY) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', marginBottom: '16px' }}>
        {stories.map((s, i) => (
          <div key={i} style={{ background: '#0f0f0f', padding: '10px', borderRadius: '6px', border: '1px solid #222' }}>
            <div style={{ fontSize: '0.6rem', color: '#bbb', fontWeight: '700', marginBottom: '4px', textTransform: 'uppercase' }}>{s.label}</div>
            <div style={{ fontSize: '0.95rem', fontWeight: 'bold', marginBottom: '3px', color: '#fff' }}>{s.icon} {s.value}</div>
            <div style={{ fontSize: '0.62rem', color: '#888', lineHeight: '1.3' }}>{s.desc}</div>
          </div>
        ))}
      </div>

      {/* 4. LLM INFERENCE BREAKDOWN */}
      <section style={{ marginBottom: '16px', padding: '12px', background: '#0a0a0a', borderRadius: '6px', border: '1px solid #1a1a1a' }}>
        <h3 style={{ fontSize: '0.68rem', color: '#58a6ff', margin: '0 0 10px 0', borderBottom: '1px solid #222', paddingBottom: '6px', fontWeight: '700' }}>AI INFERENCE LOG</h3>
        {Object.entries(stats.llmStats).length > 0 ? Object.entries(stats.llmStats).map(([platform, count]) => (
          <div key={platform} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.75rem', marginBottom: '6px' }}>
            <span style={{ color: '#ddd', fontWeight: '500' }}>{platform.toUpperCase()}</span>
            <span style={{ color: '#aaa' }}>
               <strong style={{ color: '#fff' }}>{count}</strong> prompts / <span style={{ color: '#00ff88', fontWeight: '600' }}>{(count * 0.3).toFixed(2)}g</span>
            </span>
          </div>
        )) : <div style={{ fontSize: '0.68rem', color: '#666', textAlign: 'center' }}>Waiting for AI interaction...</div>}
      </section>

      {/* 5. DYNAMIC AUDIT BUTTON */}
      <button 
        onClick={runAudit}
        disabled={isAuditing}
        style={{ 
          width: '100%', 
          padding: '10px',
          background: 'transparent',
          cursor: 'pointer',
          borderRadius: '6px',
          fontWeight: 'bold',
          fontSize: '0.75rem',
          transition: 'all 0.3s ease',
          border: `2px solid ${audit ? (audit.ecoScore > 80 ? '#00ff88' : '#ff4444') : '#00ff88'}`,
          color: '#ffffff'
        }}
      >
        {!audit ? (isAuditing ? "EXECUTING AUDIT..." : "ANALYZE DOM EFFICIENCY") : (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>NODES: {audit.nodeCount}</span>
            <span style={{ color: audit.ecoScore > 80 ? '#00ff88' : '#ff4444' }}>ECO-RATING: {audit.ecoScore}%</span>
          </div>
        )}
      </button>

    
      {/* Support Section */}
      <div style={{ 
        marginTop: '12px', 
        padding: '9px', 
        background: 'linear-gradient(135deg, rgba(0,255,136,0.05) 0%, rgba(88,166,255,0.05) 100%)', 
        borderRadius: '6px', 
        textAlign: 'center',
        border: '1px solid rgba(255,255,255,0.08)'
      }}>
        <p style={{ fontSize: '0.62rem', color: '#999', margin: '0 0 6px 0' }}>
          BitGreen is free & ad-free for the planet.
        </p>
        <button 
          onClick={() => window.open('https://www.buymeacoffee.com/yourusername', '_blank')}
          style={{ 
            background: 'linear-gradient(90deg, #FFDD00, #FFB800)', 
            color: '#000', 
            border: 'none', 
            padding: '5px 10px', 
            borderRadius: '12px', 
            fontSize: '0.6rem', 
            fontWeight: 'bold', 
            cursor: 'pointer' 
          }}
        >
          ☕ Support
        </button>
      </div>

      {/* Methodology Footer */}
      <div style={{ 
        marginTop: '10px', 
        padding: '8px 10px', 
        background: 'rgba(255,255,255,0.02)', 
        borderRadius: '6px',
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '4px 10px'
      }}>
        <span style={{ fontSize: '0.52rem', color: '#666' }}>📊 <strong style={{ color: '#ffffff' }}>Carbon:</strong> 0.06g/GB</span>
        <span style={{ fontSize: '0.52rem', color: '#666' }}>💧 <strong style={{ color: '#888' }}>Water:</strong> 0.5L/20 prompts</span>
        <span style={{ fontSize: '0.52rem', color: '#666' }}>⚡ <strong style={{ color: '#888' }}>Energy:</strong> 0.3Wh/inference</span>
        <span style={{ fontSize: '0.52rem', color: '#666' }}>🔲 <strong style={{ color: '#888' }}>Nodes:</strong> CPU thermal</span>
      </div>
    </div>
  );
}

export default App;