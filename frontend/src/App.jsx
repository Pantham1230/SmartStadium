import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import StadiumMap from './components/StadiumMap';
import {
  startSimulation,
  stopSimulation,
  getSimulationState,
  getRoute,
  getSuggestions,
  getInsights,
} from './api';

/* ─── Inline style tokens (avoids Tailwind class-name issues) ─── */
const C = {
  bg:        '#0a0a0c',
  card:      'rgba(22,22,26,0.70)',
  border:    'rgba(255,255,255,0.08)',
  primary:   '#3b82f6',
  success:   '#10b981',
  warning:   '#f59e0b',
  danger:    '#ef4444',
  muted:     '#64748b',
  text:      '#e2e8f0',
  textDim:   '#94a3b8',
  cyan:      '#22d3ee',
};

const card = {
  background: C.card,
  backdropFilter: 'blur(12px)',
  border: `1px solid ${C.border}`,
  borderRadius: '1rem',
  padding: '1.5rem',
};

/* ─────────────────────────────────────────── */
const App = () => {
  const [data,          setData]          = useState(null);
  const [isRunning,     setIsRunning]     = useState(false);
  const [selectedNodes, setSelectedNodes] = useState([]);
  const [routes,        setRoutes]        = useState(null);
  const [suggestions,   setSuggestions]   = useState([]);
  const [insights,      setInsights]      = useState(null);
  const [loading,       setLoading]       = useState(true);
  const [toastAlerts,   setToastAlerts]   = useState([]);
  const [numUsers,      setNumUsers]      = useState(100);
  const [routeVisibility, setRouteVisibility] = useState({
    shortest: true,
    smart: true,
  });

  const fetchState = useCallback(async () => {
    try {
      const r = await getSimulationState();
      setData(r.data);
    } catch {
      // no-op
    }
  }, []);

  const fetchSuggestions = useCallback(async () => {
    try {
      const r = await getSuggestions();
      setSuggestions(r.data);
    } catch {
      // no-op
    }
  }, []);

  const fetchInsights = useCallback(async () => {
    try {
      const r = await getInsights();
      setInsights(r.data);
    } catch {
      // no-op
    }
  }, []);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([fetchState(), fetchSuggestions(), fetchInsights()]);
    setLoading(false);
  }, [fetchState, fetchSuggestions, fetchInsights]);

  useEffect(() => {
    fetchAll();
  }, [fetchAll]);

  useEffect(() => {
    if (!isRunning) return;
    const id = setInterval(() => {
      fetchState();
      fetchSuggestions();
      fetchInsights();
    }, 1200);
    return () => clearInterval(id);
  }, [isRunning, fetchState, fetchSuggestions, fetchInsights]);

  const handleStart = async () => {
    await startSimulation(numUsers);
    setIsRunning(true);
    fetchAll();
  };

  const handleStop = async () => {
    await stopSimulation();
    setIsRunning(false);
    setRoutes(null);
    setSelectedNodes([]);
  };

  const handleSelectNode = async (nodeId) => {
    let next = [...selectedNodes];
    if (next.includes(nodeId)) {
      next = next.filter(id => id !== nodeId);
    } else {
      if (next.length >= 2) next = [nodeId];
      else next.push(nodeId);
    }
    setSelectedNodes(next);
    if (next.length === 2) {
      try {
        const r = await getRoute(next[0], next[1]);
        setRoutes(r.data);
      } catch {}
    } else {
      setRoutes(null);
    }
  };

  const comparison = useMemo(() => {
    if (!routes) return null;
    const shortestMinutes = routes.shortest_minutes ?? routes.shortest.length * 2;
    const smartMinutes = routes.smart_minutes ?? routes.smart.length * 2;
    const fasterPercent = routes.faster_percent ?? (
      shortestMinutes > 0
        ? Math.round(((shortestMinutes - smartMinutes) / shortestMinutes) * 100)
        : 0
    );

    return {
      shortestMinutes,
      smartMinutes,
      fasterPercent: Math.max(fasterPercent, 0),
      savedMinutes: Math.max(shortestMinutes - smartMinutes, 0),
    };
  }, [routes]);

  const mapStats = useMemo(() => {
    return {
      totalUsers: data?.stats?.total_users ?? 0,
      crowded: insights?.busiest_node?.id
        ? insights.busiest_node.id.replace('_', ' ').toUpperCase()
        : (data?.stats?.most_crowded ?? 'N/A'),
      avgWait: insights?.avg_wait_time ?? data?.stats?.avg_wait ?? 0,
      status: insights?.system_status ?? (isRunning ? 'running' : 'idle'),
    };
  }, [data, insights, isRunning]);

  const liveAlerts = useMemo(() => {
    const insightAlerts = (insights?.alerts || []).map((text) => ({
      title: 'Smart Alert',
      text,
      type: 'warning',
    }));
    return [...insightAlerts, ...suggestions].slice(0, 4);
  }, [insights, suggestions]);

  useEffect(() => {
    if (liveAlerts.length === 0) {
      return;
    }

    setToastAlerts((prev) => {
      const existing = new Set(prev.map((a) => a.key));
      const now = Date.now();
      const additions = liveAlerts
        .filter((a) => !existing.has(`${a.title}:${a.text}`))
        .map((a, idx) => ({
          ...a,
          key: `${a.title}:${a.text}`,
          id: `${a.title}-${now}-${idx}`,
        }));

      if (additions.length === 0) {
        return prev;
      }

      return [...prev, ...additions].slice(-4);
    });
  }, [liveAlerts]);

  useEffect(() => {
    if (toastAlerts.length === 0) {
      return;
    }

    const timers = toastAlerts.map((alert) => setTimeout(() => {
      setToastAlerts((prev) => prev.filter((item) => item.id !== alert.id));
    }, 4800));

    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [toastAlerts]);

  return (
    <div
      className="futuristic-bg stadium-theme-bg"
      style={{
        minHeight: '100vh',
        background: C.bg,
        color: C.text,
        padding: '2rem',
        fontFamily: "'Space Grotesk', 'Inter', system-ui, sans-serif",
      }}
    >
      <div className="stadium-overlay stadium-overlay--base" aria-hidden="true" />
      <div className="stadium-overlay stadium-overlay--sports" aria-hidden="true" />
      <div className="stadium-overlay stadium-overlay--crowd" aria-hidden="true" />
      <div className="stadium-overlay stadium-overlay--lights" aria-hidden="true" />
      <div className="stadium-beam stadium-beam--left" aria-hidden="true" />
      <div className="stadium-beam stadium-beam--right" aria-hidden="true" />

      <AnimatePresence>
        {toastAlerts.length > 0 && (
          <motion.div
            className="alert-stack"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
          >
            {toastAlerts.map((alert, idx) => (
              <motion.div
                key={alert.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 22 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
              >
                <SuggestionItem s={alert} elevated />
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Header ── */}
      <header style={{ maxWidth:1280, margin:'0 auto 2rem', display:'flex', flexWrap:'wrap', alignItems:'center', justifyContent:'space-between', gap:'1rem' }}>
        <div>
          <h1 style={{ margin:0, fontSize:'2.2rem', fontWeight:900,
            background:'linear-gradient(135deg,#fff,#94a3b8)',
            WebkitBackgroundClip:'text', WebkitTextFillColor:'transparent' }}>
            SmartStadium
          </h1>
          <p style={{ margin:'0.3rem 0 0', fontSize:'0.75rem', fontWeight:600,
            letterSpacing:'0.12em', textTransform:'uppercase', color:C.muted }}>
            Real-Time Crowd Optimization System · AI-Powered Navigation
          </p>
        </div>

        {/* Controls */}
        <div style={{ display:'flex', alignItems:'center', gap:'0.75rem',
          background:'rgba(255,255,255,0.04)', border:`1px solid ${C.border}`,
          borderRadius:'1rem', padding:'0.5rem 1rem' }}>
          <span style={{ color:C.muted, fontSize:'0.85rem', fontWeight:600 }}>Users:</span>
          <input
            type="number" value={numUsers}
            onChange={e => setNumUsers(Math.max(10, Math.min(500, +e.target.value)))}
            style={{ width:60, background:'transparent', border:'none', outline:'none',
              color:C.text, fontWeight:700, fontSize:'1rem', textAlign:'center' }}
          />
          <button onClick={isRunning ? handleStop : handleStart}
            style={{
              display:'flex', alignItems:'center', gap:6,
              padding:'0.55rem 1.4rem', borderRadius:'0.75rem', border:'none',
              cursor:'pointer', fontWeight:700, fontSize:'0.9rem',
              transition:'all 0.2s',
              background: isRunning ? 'rgba(239,68,68,0.15)' : C.primary,
              color:       isRunning ? C.danger : '#fff',
              boxShadow:   isRunning ? 'none' : `0 0 20px ${C.primary}55`,
              outline:     isRunning ? `1px solid ${C.danger}44` : 'none',
            }}>
            {isRunning ? '⬛ Stop Sim' : '▶ Start Sim'}
          </button>
        </div>
      </header>

      <main className="app-grid" style={{ maxWidth:1280, margin:'0 auto', display:'grid', gap:'1.5rem' }}>

        {/* ── Left ── */}
        <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>

          {/* Stats Row */}
          <div className="dashboard-grid" style={{ display:'grid', gap:'1rem' }}>
            <StatCard label="Total Users" value={mapStats.totalUsers} accent={C.primary} icon="USERS" />
            <StatCard label="Most Crowded Node" value={mapStats.crowded} accent={C.danger} icon="HEAT" />
            <StatCard label="Average Wait Time" value={`${mapStats.avgWait} min`} accent={C.warning} icon="WAIT" />
            <StatCard
              label="System Status"
              value={mapStats.status.toUpperCase()}
              accent={mapStats.status === 'running' ? C.success : C.muted}
              icon="STATUS"
            />
          </div>

          {/* Map */}
          <div style={{ ...card, padding:'1rem' }}>
            {loading && <div className="loading-strip" />}
            {data
              ? (
                <StadiumMap
                  data={data}
                  onSelectNode={handleSelectNode}
                  selectedNodes={selectedNodes}
                  routes={routes}
                  routeVisibility={routeVisibility}
                />
              )
              : <div style={{ height:550, display:'flex', alignItems:'center', justifyContent:'center',
                  border:'2px dashed rgba(255,255,255,0.06)', borderRadius:'1rem', color:C.muted, fontSize:'0.95rem' }}>
                  ▶ Start simulation to view the stadium map
                </div>
            }
          </div>

          {/* Route Comparison */}
          {routes && comparison && (
            <div style={{ ...card, display:'grid', gridTemplateColumns:'1fr 1fr', gap:'1rem' }}>
              <RouteCard label="Shortest Path" time={comparison.shortestMinutes} color="#3b82f6" note="Distance-first" icon="BASE" />
              <RouteCard label="Smart Path" time={comparison.smartMinutes} color="#10b981" note="AI congestion-aware" icon="SMART" />

              <div style={{ gridColumn:'1 / -1', borderTop:`1px solid ${C.border}`, paddingTop:'0.8rem', display:'flex', justifyContent:'space-between', gap:'1rem', flexWrap:'wrap' }}>
                <div style={{ color:C.textDim, fontSize:'0.82rem' }}>
                  Shortest: {comparison.shortestMinutes} mins | Smart: {comparison.smartMinutes} mins ({comparison.fasterPercent}% faster)
                </div>
                <div style={{ display:'flex', gap:'0.5rem' }}>
                  <TogglePill
                    active={routeVisibility.shortest}
                    color="#3b82f6"
                    onClick={() => setRouteVisibility((v) => ({ ...v, shortest: !v.shortest }))}
                  >
                    Show Shortest
                  </TogglePill>
                  <TogglePill
                    active={routeVisibility.smart}
                    color="#10b981"
                    onClick={() => setRouteVisibility((v) => ({ ...v, smart: !v.smart }))}
                  >
                    Show Smart
                  </TogglePill>
                </div>
              </div>

              {comparison.savedMinutes > 0 && (
                <motion.div
                  className="smart-win"
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                >
                  You saved {comparison.savedMinutes.toFixed(1)} minutes by using smart route.
                </motion.div>
              )}
            </div>
          )}
        </div>

        {/* ── Right ── */}
        <div style={{ display:'flex', flexDirection:'column', gap:'1rem' }}>

          {/* Suggestions */}
          <div style={card}>
            <h3 style={{ margin:'0 0 1rem', fontSize:'1rem', fontWeight:700, display:'flex', alignItems:'center', gap:8 }}>
              <span style={{ color:C.primary }}>💡</span> Smart Suggestions
            </h3>
            <div style={{ display:'flex', flexDirection:'column', gap:'0.75rem' }}>
              {suggestions.length > 0
                ? suggestions.map((s, i) => <SuggestionItem key={i} s={s} />)
                : <p style={{ color:C.muted, fontSize:'0.85rem', textAlign:'center', margin:'2rem 0' }}>
                    Start simulation to see AI suggestions
                  </p>
              }
            </div>
          </div>

          {/* Nav Control */}
          <div style={card}>
            <h3 style={{ margin:'0 0 0.5rem', fontSize:'1rem', fontWeight:700 }}>🗺️ Navigation</h3>
            <p style={{ color:C.muted, fontSize:'0.8rem', lineHeight:1.6, margin:'0 0 1rem' }}>
              Click <b style={{color:'#8b5cf6'}}>two nodes</b> on the map to compare Shortest vs Smart paths.
            </p>
            {['Source','Destination'].map((lbl, i) => (
              <div key={lbl} style={{ marginBottom:'0.5rem', padding:'0.65rem 1rem',
                borderRadius:'0.6rem', display:'flex', justifyContent:'space-between', alignItems:'center',
                border: selectedNodes[i]
                  ? `1px solid ${i === 0 ? '#3b82f6' : '#10b981'}`
                  : `1px solid ${C.border}`,
                background: selectedNodes[i]
                  ? i === 0
                    ? 'linear-gradient(90deg, rgba(59,130,246,0.2), rgba(59,130,246,0.05))'
                    : 'linear-gradient(90deg, rgba(16,185,129,0.2), rgba(16,185,129,0.05))'
                  : 'rgba(255,255,255,0.03)',
                boxShadow: selectedNodes[i]
                  ? i === 0
                    ? '0 0 0 1px rgba(59,130,246,0.2), 0 10px 24px rgba(59,130,246,0.18)'
                    : '0 0 0 1px rgba(16,185,129,0.2), 0 10px 24px rgba(16,185,129,0.18)'
                  : 'none',
                transition: 'all 0.25s ease',
              }}>
                <span style={{ fontSize:'0.7rem', fontWeight:800, textTransform:'uppercase', color:C.muted }}>{lbl}</span>
                <span style={{ fontSize:'0.87rem', fontWeight:800, color: selectedNodes[i] ? '#e2e8f0' : '#94a3b8' }}>
                  {selectedNodes[i] || `Select ${lbl}`}
                </span>
              </div>
            ))}
          </div>

          {/* Legend */}
          <div style={{ ...card, padding:'1rem 1.5rem' }}>
            <h3 style={{ margin:'0 0 0.75rem', fontSize:'0.9rem', fontWeight:700, color:C.muted }}>DENSITY LEGEND</h3>
            {[['Low',C.success],['Medium',C.warning],['High',C.danger]].map(([l,c]) => (
              <div key={l} style={{ display:'flex', alignItems:'center', gap:8, marginBottom:6 }}>
                <div style={{ width:12, height:12, borderRadius:'50%', background:c, boxShadow:`0 0 8px ${c}` }}/>
                <span style={{ fontSize:'0.82rem', color:C.textDim }}>{l} Density</span>
              </div>
            ))}
            <div style={{ marginTop:12, borderTop:`1px solid ${C.border}`, paddingTop:10, display:'flex', flexDirection:'column', gap:6 }}>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <div style={{ width:20, height:3, background:'#3b82f6', borderRadius:2 }}/>
                <span style={{ fontSize:'0.82rem', color:C.textDim }}>Shortest Path</span>
              </div>
              <div style={{ display:'flex', alignItems:'center', gap:8 }}>
                <div style={{ width:20, height:3, background:C.success, borderRadius:2, borderStyle:'dashed' }}/>
                <span style={{ fontSize:'0.82rem', color:C.textDim }}>Smart Path (AI)</span>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};

/* ──────── Sub-components ──────── */
const StatCard = ({ label, value, accent, icon }) => (
  <motion.div
    whileHover={{ y: -4 }}
    style={{
    background:'rgba(22,22,26,0.7)', backdropFilter:'blur(12px)',
    border:'1px solid rgba(255,255,255,0.08)', borderRadius:'1rem',
    padding:'1.2rem', display:'flex', alignItems:'center', gap:'1rem',
    transition:'border-color 0.3s', boxShadow:`0 12px 40px ${accent}18`,
  }}>
    <div style={{ fontSize:'0.65rem', fontWeight:800, letterSpacing:'0.08em', padding:'0.72rem', background:`${accent}18`,
      borderRadius:'0.75rem', border:`1px solid ${accent}50`, color:accent }}>{icon}</div>
    <div>
      <div style={{ color:'#64748b', fontSize:'0.68rem', fontWeight:700,
        textTransform:'uppercase', letterSpacing:'0.1em', marginBottom:4 }}>{label}</div>
      <div style={{ color:'#fff', fontSize:'1.5rem', fontWeight:900 }}>{value}</div>
    </div>
  </motion.div>
);

const RouteCard = ({ label, time, color, note, icon }) => (
  <div style={{ padding:'1rem', borderRadius:'0.75rem',
    border:`1px solid ${color}30`, background:`${color}10` }}>
    <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', marginBottom:8 }}>
      <span style={{ fontSize:'0.7rem', fontWeight:800, textTransform:'uppercase',
        letterSpacing:'0.08em', color }}>{icon} {label}</span>
    </div>
    <div style={{ fontSize:'1.8rem', fontWeight:900, color:'#fff' }}>{time.toFixed(1)} min</div>
    <div style={{ fontSize:'0.72rem', color:'#64748b', marginTop:4 }}>{note}</div>
  </div>
);

const SuggestionItem = ({ s, elevated = false }) => {
  const palette = {
    warning: { bg:'rgba(245,158,11,0.08)', border:'rgba(245,158,11,0.25)', icon:'⚠️' },
    success: { bg:'rgba(16,185,129,0.08)', border:'rgba(16,185,129,0.25)', icon:'✅' },
    info:    { bg:'rgba(59,130,246,0.08)', border:'rgba(59,130,246,0.25)', icon:'ℹ️' },
  };
  const p = palette[s.type] || palette.info;
  return (
    <div style={{ padding:'0.75rem 1rem', borderRadius:'0.75rem',
      border:`1px solid ${p.border}`, background:p.bg, display:'flex', gap:10, alignItems:'flex-start',
      boxShadow: elevated ? '0 10px 30px rgba(0,0,0,0.35)' : 'none' }}>
      <span style={{ fontSize:'1rem' }}>{p.icon}</span>
      <div>
        <div style={{ fontWeight:700, fontSize:'0.85rem', marginBottom:3 }}>{s.title}</div>
        <div style={{ fontSize:'0.78rem', color:'#94a3b8', lineHeight:1.5 }}>{s.text}</div>
      </div>
    </div>
  );
};

const TogglePill = ({ active, color, children, onClick }) => (
  <button
    onClick={onClick}
    style={{
      borderRadius: '999px',
      border: `1px solid ${active ? color : 'rgba(255,255,255,0.1)'}`,
      background: active ? `${color}20` : 'rgba(255,255,255,0.03)',
      color: active ? '#ffffff' : '#94a3b8',
      fontSize: '0.75rem',
      fontWeight: 700,
      padding: '0.35rem 0.8rem',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    }}
  >
    {children}
  </button>
);

export default App;
