import React from 'react';
import { motion } from 'framer-motion';

const nodeColor = (density) => {
  if (density < 0.3) return '#10b981';
  if (density < 0.7) return '#f59e0b';
  return '#ef4444';
};

const NODE_LABELS = {
  gate_a: 'Gate A', gate_b: 'Gate B',
  stall_1: 'Stall 1', stall_2: 'Stall 2', stall_3: 'Stall 3',
  washroom_1: 'WC 1', washroom_2: 'WC 2',
  sect_a: 'Section A', sect_b: 'Section B', sect_c: 'Section C',
  p1: '●', p2: '●', p3: '●', p4: '●',
};

const NODE_ICONS = {
  gate: '🚪', stall: '🍔', washroom: '🚻', seating: '💺', path: '',
};

const StadiumMap = ({ data, onSelectNode, selectedNodes, routes, routeVisibility }) => {
  const { nodes = [], edges = [], users = [] } = data;

  const isSelected = (id) => selectedNodes.includes(id);

  const edgeInRoute = (fromId, toId, routeArr) => {
    if (!routeArr || routeArr.length < 2) return false;
    for (let i = 0; i < routeArr.length - 1; i++) {
      if ((routeArr[i] === fromId && routeArr[i+1] === toId) ||
          (routeArr[i] === toId   && routeArr[i+1] === fromId)) return true;
    }
    return false;
  };

  return (
    <div style={{
      position: 'relative', borderRadius: '1rem', overflow: 'hidden',
      background: 'radial-gradient(circle at 18% 15%, rgba(34,211,238,0.12), transparent 40%), linear-gradient(135deg,#0d1117 0%,#0a0f1a 100%)',
      border: '1px solid rgba(255,255,255,0.06)',
    }}>
      <svg viewBox="0 0 1000 800" style={{ width:'100%', display:'block' }}>
        {/* Background grid */}
        <defs>
          <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
            <path d="M 50 0 L 0 0 0 50" fill="none" stroke="rgba(255,255,255,0.025)" strokeWidth="1"/>
          </pattern>
          {/* Glow filters */}
          <filter id="glow-green"><feGaussianBlur stdDeviation="4" result="blur"/><feComposite in="SourceGraphic" in2="blur" operator="over"/></filter>
          <filter id="glow-yellow"><feGaussianBlur stdDeviation="4" result="blur"/><feComposite in="SourceGraphic" in2="blur" operator="over"/></filter>
          <filter id="glow-red"><feGaussianBlur stdDeviation="4" result="blur"/><feComposite in="SourceGraphic" in2="blur" operator="over"/></filter>
          <filter id="glow-select"><feGaussianBlur stdDeviation="8" result="blur"/><feComposite in="SourceGraphic" in2="blur" operator="over"/></filter>
        </defs>

        <rect width="100%" height="100%" fill="url(#grid)" />

        {/* Stadium shape hint */}
        <ellipse cx="500" cy="450" rx="380" ry="280"
          fill="none" stroke="rgba(59,130,246,0.06)" strokeWidth="2" strokeDasharray="12,8"/>

        {/* ── Edges ── */}
        {edges.map((edge) => {
          const from = nodes.find(n => n.id === edge.from);
          const to   = nodes.find(n => n.id === edge.to);
          if (!from || !to) return null;

          const inShortest = edgeInRoute(edge.from, edge.to, routes?.shortest);
          const inSmart    = edgeInRoute(edge.from, edge.to, routes?.smart);
          const showShortest = routeVisibility?.shortest ?? true;
          const showSmart = routeVisibility?.smart ?? true;

          const drawShortest = showShortest && inShortest;
          const drawSmart = showSmart && inSmart;

          return (
            <g key={`${edge.from}-${edge.to}`}>
              {(drawShortest || drawSmart) && (
                <line x1={from.pos[0]} y1={from.pos[1]} x2={to.pos[0]} y2={to.pos[1]}
                  stroke={drawSmart ? '#10b981' : '#3b82f6'} strokeWidth="8" strokeOpacity="0.15"/>
              )}
              <line x1={from.pos[0]} y1={from.pos[1]} x2={to.pos[0]} y2={to.pos[1]}
                stroke={drawSmart ? '#10b981' : drawShortest ? '#3b82f6' : 'rgba(255,255,255,0.1)'}
                strokeWidth={drawSmart || drawShortest ? 3 : 1.5}
                strokeDasharray={drawSmart ? '10,5' : 'none'}
                style={{ transition:'all 0.4s' }}
              />
              {(drawSmart || drawShortest) && (
                <line
                  x1={from.pos[0]}
                  y1={from.pos[1]}
                  x2={to.pos[0]}
                  y2={to.pos[1]}
                  className="flow-line"
                  stroke={drawSmart ? '#6ee7b7' : '#60a5fa'}
                  strokeWidth="1.2"
                  strokeDasharray="5 7"
                  strokeLinecap="round"
                />
              )}
            </g>
          );
        })}

        {/* ── Nodes ── */}
        {nodes.map((node) => {
          const color   = nodeColor(node.density);
          const sel     = isSelected(node.id);
          const isPaths = node.type === 'path';
          const r       = isPaths ? 5 : 11;
          const isCrowded = node.density >= 0.72;

          return (
            <g key={node.id} style={{ cursor:'pointer' }} className="node-group" onClick={() => onSelectNode(node.id)}>
              <title>{`${NODE_LABELS[node.id] || node.id} | Density ${Math.round(node.density * 100)}% | Users ${node.count}`}</title>
              {/* Outer glow */}
              {!isPaths && (
                <circle cx={node.pos[0]} cy={node.pos[1]} r={sel ? 28 : 20}
                  fill={color} opacity={sel ? 0.25 : 0.12}/>
              )}
              {/* Selection ring */}
              {sel && (
                <circle cx={node.pos[0]} cy={node.pos[1]} r={r + 8}
                  fill="none" stroke="#fff" strokeWidth="2" strokeOpacity="0.6"/>
              )}
              {/* Main circle */}
              {isCrowded && !isPaths ? (
                <motion.circle
                  className="crowded-node"
                  cx={node.pos[0]}
                  cy={node.pos[1]}
                  r={r}
                  fill={color}
                  stroke={sel ? '#fff' : 'rgba(0,0,0,0.4)'}
                  strokeWidth={sel ? 2 : 1}
                  initial={false}
                  animate={{ scale: [1, 1.14, 1] }}
                  transition={{ duration: 1.3, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ transformOrigin: `${node.pos[0]}px ${node.pos[1]}px` }}
                />
              ) : (
                <circle cx={node.pos[0]} cy={node.pos[1]} r={r}
                  fill={color} stroke={sel ? '#fff' : 'rgba(0,0,0,0.4)'} strokeWidth={sel ? 2 : 1}
                  style={{ transition:'all 0.3s' }} />
              )}

              {/* Icon (non-path nodes) */}
              {!isPaths && (
                <text x={node.pos[0]} y={node.pos[1] + 4}
                  textAnchor="middle" fontSize="10" style={{ pointerEvents:'none', userSelect:'none' }}>
                  {NODE_ICONS[node.type] || ''}
                </text>
              )}

              {/* Label */}
              {!isPaths && (
                <text x={node.pos[0]} y={node.pos[1] - 18}
                  textAnchor="middle" fill="rgba(255,255,255,0.75)"
                  fontSize="10" fontWeight="600" style={{ pointerEvents:'none', userSelect:'none' }}>
                  {NODE_LABELS[node.id] || node.id}
                </text>
              )}

              {/* Density % */}
              {!isPaths && (
                <text x={node.pos[0]} y={node.pos[1] + 26}
                  textAnchor="middle" fill={color}
                  fontSize="9" fontWeight="700" style={{ pointerEvents:'none', userSelect:'none' }}>
                  {Math.round(node.density * 100)}%
                </text>
              )}
            </g>
          );
        })}

        {/* ── Virtual Users ── */}
        {users.map((user) => (
          <motion.circle
            key={user.id}
            cx={user.pos[0]} cy={user.pos[1]}
            r="2.5"
            fill="rgba(255,255,255,0.75)"
            initial={false}
            animate={{ cx: user.pos[0], cy: user.pos[1] }}
            transition={{ type:'tween', duration:0.85, ease:'linear' }}
          />
        ))}
      </svg>
    </div>
  );
};

export default StadiumMap;
