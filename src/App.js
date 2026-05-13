import { useState, useRef, useEffect, useCallback } from 'react';
import { fetchItems, updateItemStatus, updateItemLocation } from './airtable';

const STATUS = {
  available: { label: 'Available', color: '#059669', bg: '#ecfdf5' },
  sold: { label: 'Sold', color: '#dc2626', bg: '#fef2f2' },
  reserved: { label: 'Reserved', color: '#b45309', bg: '#fffbeb' },
  in_transit: { label: 'In Transit', color: '#2563eb', bg: '#eff6ff' },
};

const chatResponses = {
  jordan: '2 pairs of Air Jordan 1 Chicago available — Size 9 & 10, Shelf A-2, $320 each.',
  yeezy: 'Yeezy Boost 350 Zebra (Shelf B-1, available) and Foam Runner Sand (Shelf B-3, reserved).',
  'size 10': 'Size 10 items: Jordan 1 Chicago · $320 / Yeezy Foam Runner · reserved / Air Max 90 · $180',
  available: '4 items currently available. Check the Inventory tab for details.',
  sold: '1 item sold: Nike Dunk Low Panda, Size 11.',
  inventory: 'Total: items in vault — check Inventory tab for full breakdown.',
  profit: 'Potential profit on available items — check Inventory tab for margins.',
  default: "I can search by model, size, brand, or location. Try: 'Jordan', 'size 10', 'available', or 'profit'.",
};

function getResponse(msg, items) {
  const l = msg.toLowerCase();
  if (l.includes('available')) return `${items.filter(i => i.status === 'available').length} items currently available.`;
  if (l.includes('sold')) return `${items.filter(i => i.status === 'sold').length} items sold.`;
  if (l.includes('total') || l.includes('inventory')) return `Total: ${items.length} items — ${items.filter(i => i.status === 'available').length} available · ${items.filter(i => i.status === 'sold').length} sold · ${items.filter(i => i.status === 'reserved').length} reserved.`;
  if (l.includes('value')) return `Retail value of available items: $${items.filter(i => i.status === 'available').reduce((a, b) => a + b.price, 0).toLocaleString()}`;
  if (l.includes('profit') || l.includes('margin')) return `Potential margin on available items: $${items.filter(i => i.status === 'available').reduce((a, b) => a + (b.price - b.cost), 0)}`;
  for (const [k, v] of Object.entries(chatResponses)) {
    if (l.includes(k)) return v;
  }
  const found = items.filter(i =>
    i.name.toLowerCase().includes(l) ||
    i.brand.toLowerCase().includes(l) ||
    i.size.toLowerCase().includes(l) ||
    i.location.toLowerCase().includes(l)
  );
  if (found.length > 0) return found.map(i => `${i.name} · Size ${i.size} · ${i.location} · $${i.price} · ${STATUS[i.status]?.label}`).join('\n');
  return chatResponses.default;
}

const NAV = [
  { id: 'home', label: 'Overview', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9,22 9,12 15,12 15,22"/></svg> },
  { id: 'inventory', label: 'Inventory', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/></svg> },
  { id: 'scan', label: 'Scan', icon: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="5" height="5" rx="0.5"/><rect x="16" y="3" width="5" height="5" rx="0.5"/><rect x="3" y="16" width="5" height="5" rx="0.5"/><line x1="21" y1="16" x2="21" y2="21"/><line x1="16" y1="21" x2="21" y2="21"/><line x1="12" y1="3" x2="12" y2="7"/><line x1="12" y1="17" x2="12" y2="21"/><line x1="3" y1="12" x2="7" y2="12"/><line x1="17" y1="12" x2="21" y2="12"/></svg> },
  { id: 'chat', label: 'Assistant', icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg> },
];

// ── ITEM DETAIL ──────────────────────────────────────────────────────
function ItemDetail({ item, onClose, onAction, actionDone }) {
  const [moveMode, setMoveMode] = useState(false);
  const [newLocation, setNewLocation] = useState('');
  const st = STATUS[item.status] || STATUS.available;
  const margin = item.price - item.cost;

  function handleAction(action) {
    if (action === 'move') { setMoveMode(true); return; }
    onAction(action, item);
  }

  function handleMove() {
    if (!newLocation.trim()) return;
    onAction('move', item, newLocation);
  }

  if (actionDone) return (
    <div style={{ position: 'fixed', inset: 0, background: '#fafaf8', zIndex: 100, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, maxWidth: 430, margin: '0 auto' }}>
      <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#0a0a09', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
      </div>
      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 600, color: '#0a0a09' }}>
        {actionDone === 'sell' ? 'Marked as Sold' : actionDone === 'reserve' ? 'Reserved' : 'Location Updated'}
      </div>
      <div style={{ fontSize: 13, color: '#9ca3af', textAlign: 'center', lineHeight: 1.7 }}>Inventory updated<br />Airtable synced</div>
    </div>
  );

  return (
    <div style={{ position: 'fixed', inset: 0, background: '#fafaf8', zIndex: 100, overflowY: 'auto', maxWidth: 430, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ background: '#fff', padding: '52px 24px 20px', borderBottom: '1px solid #ebebea', position: 'sticky', top: 0, zIndex: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <button onClick={onClose} style={{ width: 36, height: 36, borderRadius: 10, background: '#f4f4f2', border: 'none', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0a0a09" strokeWidth="2.5" strokeLinecap="round"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 500, letterSpacing: 0.3 }}>Item Detail</div>
            <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 17, fontWeight: 700, color: '#0a0a09', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
          </div>
          <span style={{ fontSize: 10, color: st.color, fontWeight: 700, background: st.bg, padding: '4px 10px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: 0.5, flexShrink: 0 }}>{st.label}</span>
        </div>
      </div>

      <div style={{ padding: '20px 24px 100px' }}>
        {/* Visual */}
        <div style={{ width: '100%', height: 130, background: '#fff', borderRadius: 20, border: '1px solid #ebebea', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: '50%', background: st.bg, border: `2px solid ${st.color}`, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 8px' }}>
              <div style={{ width: 14, height: 14, borderRadius: '50%', background: st.color }} />
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 500 }}>{item.brand}</div>
          </div>
        </div>

        {/* Info grid */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
          {[
            { l: 'Size', v: `US ${item.size}` },
            { l: 'Colorway', v: item.colorway },
            { l: 'SKU', v: item.sku },
            { l: 'Condition', v: item.condition },
            { l: 'Location', v: item.location },
            { l: 'Status', v: st.label, color: st.color },
          ].map(d => (
            <div key={d.l} style={{ background: '#fff', borderRadius: 12, padding: '12px 14px', border: '1px solid #ebebea' }}>
              <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.5 }}>{d.l}</div>
              <div style={{ fontSize: 13, color: d.color || '#0a0a09', fontWeight: 600, marginTop: 4 }}>{d.v || '—'}</div>
            </div>
          ))}
        </div>

        {/* Pricing */}
        <div style={{ background: '#fff', borderRadius: 16, padding: '16px 18px', border: '1px solid #ebebea', marginBottom: 16 }}>
          <div style={{ fontSize: 11, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 14 }}>Pricing</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { l: 'Cost', v: `$${item.cost}`, color: '#9ca3af' },
              { l: 'Price', v: `$${item.price}`, color: '#0a0a09' },
              { l: 'Margin', v: `$${margin}`, color: margin > 0 ? '#059669' : '#dc2626' },
            ].map(d => (
              <div key={d.l} style={{ textAlign: 'center' }}>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 700, color: d.color }}>{d.v}</div>
                <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{d.l}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Notes */}
        {item.notes && (
          <div style={{ background: '#fff', borderRadius: 16, padding: '14px 16px', border: '1px solid #ebebea', marginBottom: 16 }}>
            <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Notes</div>
            <div style={{ fontSize: 13, color: '#334155', lineHeight: 1.6 }}>{item.notes}</div>
          </div>
        )}

        {/* Actions */}
        {(item.status === 'available' || item.status === 'reserved') && !moveMode && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', marginBottom: 4, fontWeight: 500, letterSpacing: 0.5, textTransform: 'uppercase' }}>Actions</div>
            <button onClick={() => handleAction('sell')} style={{ background: '#0a0a09', border: 'none', borderRadius: 14, padding: '15px', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Mark as Sold</button>
            {item.status === 'available' && (
              <button onClick={() => handleAction('reserve')} style={{ background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '15px', color: '#0a0a09', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Reserve</button>
            )}
            <button onClick={() => handleAction('move')} style={{ background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '15px', color: '#0a0a09', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Move Location</button>
          </div>
        )}

        {moveMode && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', marginBottom: 4, fontWeight: 500, letterSpacing: 0.5, textTransform: 'uppercase' }}>New Location</div>
            <input value={newLocation} onChange={e => setNewLocation(e.target.value)} placeholder="e.g. Shelf B-2, Box C-1..." style={{ width: '100%', background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '14px 16px', fontSize: 14, outline: 'none', color: '#0a0a09', boxSizing: 'border-box' }} />
            <button onClick={handleMove} style={{ background: '#0a0a09', border: 'none', borderRadius: 14, padding: '15px', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Confirm Move</button>
            <button onClick={() => setMoveMode(false)} style={{ background: 'none', border: 'none', padding: '12px', color: '#9ca3af', fontSize: 13, cursor: 'pointer' }}>Back</button>
          </div>
        )}

        {item.status === 'sold' && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 14, padding: '14px', textAlign: 'center' }}>
            <div style={{ fontSize: 13, color: '#dc2626', fontWeight: 600 }}>This item has been sold</div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────
export default function App() {
  const [tab, setTab] = useState('home');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('all');
  const [scanning, setScanning] = useState(false);
  const [scanned, setScanned] = useState(null);
  const [actionDone, setActionDone] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [itemActionDone, setItemActionDone] = useState(null);
  const [chat, setChat] = useState([{ role: 'ai', text: "Hello. I'm your Vaulta assistant. Ask me anything about your inventory — locations, availability, margins, or sales." }]);
  const [msg, setMsg] = useState('');
  const chatRef = useRef(null);

  const loadItems = useCallback(async () => {
    try {
      const data = await fetchItems();
      setItems(data);
    } catch (e) {
      console.error('Airtable error:', e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadItems(); }, [loadItems]);
  useEffect(() => { chatRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chat]);

  const stats = {
    total: items.length,
    available: items.filter(i => i.status === 'available').length,
    sold: items.filter(i => i.status === 'sold').length,
    reserved: items.filter(i => i.status === 'reserved').length,
    value: items.filter(i => i.status === 'available').reduce((a, b) => a + b.price, 0),
  };

  async function handleItemAction(action, item, newLoc) {
    if (action === 'sell') {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'sold' } : i));
      setItemActionDone('sell');
      try { await updateItemStatus(item.id, 'Sold'); } catch (e) { console.error(e); }
    } else if (action === 'reserve') {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, status: 'reserved' } : i));
      setItemActionDone('reserve');
      try { await updateItemStatus(item.id, 'Reserved'); } catch (e) { console.error(e); }
    } else if (action === 'move') {
      setItems(prev => prev.map(i => i.id === item.id ? { ...i, location: newLoc } : i));
      setItemActionDone('move');
      try { await updateItemLocation(item.id, newLoc); } catch (e) { console.error(e); }
    }
    setTimeout(() => { setItemActionDone(null); setSelectedItem(null); }, 2500);
  }

  async function simulateScan() {
    setScanning(true);
    setScanned(null);
    setActionDone(null);
    await new Promise(r => setTimeout(r, 2000));
    const avail = items.filter(i => i.status === 'available');
    if (avail.length > 0) setScanned(avail[Math.floor(Math.random() * avail.length)]);
    setScanning(false);
  }

  async function doScanAction(action) {
    if (!scanned) return;
    const newStatus = action === 'sell' ? 'Sold' : 'Reserved';
    setItems(prev => prev.map(i => i.id === scanned.id ? { ...i, status: action === 'sell' ? 'sold' : 'reserved' } : i));
    setActionDone(action);
    try { await updateItemStatus(scanned.id, newStatus); } catch (e) { console.error(e); }
    setTimeout(() => { setScanned(null); setActionDone(null); }, 2500);
  }

  function sendMsg() {
    if (!msg.trim()) return;
    const userMsg = msg;
    setMsg('');
    setChat(prev => [...prev, { role: 'user', text: userMsg }]);
    setTimeout(() => setChat(prev => [...prev, { role: 'ai', text: getResponse(userMsg, items) }]), 700);
  }

  const filtered = filter === 'all' ? items : items.filter(i => i.status === filter);

  const s = {
    wrap: { minHeight: '100vh', background: '#fafaf8', fontFamily: "'DM Sans', sans-serif", maxWidth: 430, margin: '0 auto', display: 'flex', flexDirection: 'column' },
    topBar: { background: '#fafaf8', padding: '52px 24px 0', position: 'sticky', top: 0, zIndex: 20 },
    topInner: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingBottom: 16, borderBottom: '1px solid #ebebea' },
    logo: { fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 700, color: '#0a0a09', letterSpacing: -0.5 },
    sub: { fontSize: 12, color: '#9ca3af', fontWeight: 400, marginTop: 1, letterSpacing: 0.3 },
    live: { display: 'flex', alignItems: 'center', gap: 6 },
    liveDot: { width: 6, height: 6, borderRadius: '50%', background: '#059669' },
    liveText: { fontSize: 11, color: '#059669', fontWeight: 600, letterSpacing: 0.5 },
    content: { flex: 1, overflowY: 'auto', paddingBottom: 90 },
    nav: { position: 'fixed', bottom: 0, left: '50%', transform: 'translateX(-50%)', width: '100%', maxWidth: 430, background: 'rgba(250,250,248,0.95)', backdropFilter: 'blur(20px)', borderTop: '1px solid #ebebea', display: 'flex', padding: '10px 8px 28px', zIndex: 50 },
  };

  if (loading) return (
    <div style={{ ...s.wrap, alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 28, fontWeight: 700, color: '#0a0a09', letterSpacing: -0.5, marginBottom: 12 }}>Vaulta</div>
      <div style={{ fontSize: 12, color: '#9ca3af' }}>Loading inventory...</div>
    </div>
  );

  if (selectedItem) {
    const liveItem = items.find(i => i.id === selectedItem.id) || selectedItem;
    return <ItemDetail item={liveItem} onClose={() => setSelectedItem(null)} onAction={handleItemAction} actionDone={itemActionDone} />;
  }

  return (
    <div style={s.wrap}>
      <div style={s.topBar}>
        <div style={s.topInner}>
          <div>
            <div style={s.logo}>Vaulta</div>
            <div style={s.sub}>{tab === 'home' ? 'Overview' : tab === 'inventory' ? 'Inventory' : tab === 'scan' ? 'QR Scanner' : 'AI Assistant'}</div>
          </div>
          <div style={s.live}>
            <div style={s.liveDot} />
            <span style={s.liveText}>LIVE</span>
          </div>
        </div>
      </div>

      <div style={s.content}>

        {/* HOME */}
        {tab === 'home' && (
          <div style={{ padding: '24px 24px 0' }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 20 }}>
              {[{ label: 'Available', val: stats.available, color: '#059669' }, { label: 'Sold', val: stats.sold, color: '#dc2626' }, { label: 'Reserved', val: stats.reserved, color: '#b45309' }].map(st => (
                <div key={st.label} style={{ background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '14px 12px', textAlign: 'center' }}>
                  <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 700, color: '#0a0a09' }}>{st.val}</div>
                  <div style={{ fontSize: 10, color: st.color, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{st.label}</div>
                </div>
              ))}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 20 }}>
              {[
                { label: 'Scan Item', sub: 'QR code scanner', action: 'scan', dark: true },
                { label: 'Inventory', sub: `${stats.total} items total`, action: 'inventory', dark: false },
                { label: 'AI Assistant', sub: 'Ask anything', action: 'chat', dark: false },
                { label: 'Refresh', sub: 'Sync with Airtable', action: null, dark: false },
              ].map((q, i) => (
                <button key={i} onClick={() => q.action ? setTab(q.action) : loadItems()} style={{ background: q.dark ? '#0a0a09' : '#fff', border: `1px solid ${q.dark ? '#0a0a09' : '#ebebea'}`, borderRadius: 16, padding: '18px 16px', textAlign: 'left', cursor: 'pointer', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: q.dark ? '#fff' : '#0a0a09' }}>{q.label}</div>
                  <div style={{ fontSize: 11, color: q.dark ? '#6b7280' : '#9ca3af' }}>{q.sub}</div>
                </button>
              ))}
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 600, color: '#0a0a09' }}>Recent Items</div>
                <button onClick={() => setTab('inventory')} style={{ background: 'none', border: 'none', fontSize: 12, color: '#9ca3af', cursor: 'pointer' }}>View all</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                {items.slice(0, 5).map((item, i, arr) => (
                  <div key={item.id} onClick={() => setSelectedItem(item)} style={{ background: '#fff', borderRadius: i === 0 ? '14px 14px 4px 4px' : i === arr.length - 1 ? '4px 4px 14px 14px' : '4px', padding: '14px 16px', display: 'flex', alignItems: 'center', gap: 14, cursor: 'pointer' }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: '#f4f4f2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: STATUS[item.status]?.color || '#9ca3af' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 500, color: '#0a0a09', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 1 }}>{item.brand} · US {item.size} · {item.location}</div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 14, fontWeight: 600, color: '#0a0a09' }}>${item.price}</div>
                      <div style={{ fontSize: 10, color: STATUS[item.status]?.color, fontWeight: 600, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{STATUS[item.status]?.label}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* INVENTORY */}
        {tab === 'inventory' && (
          <div style={{ padding: '20px 24px 0' }}>
            <div style={{ display: 'flex', gap: 6, marginBottom: 18, overflowX: 'auto', paddingBottom: 2 }}>
              {['all', 'available', 'sold', 'reserved'].map(f => (
                <button key={f} onClick={() => setFilter(f)} style={{ padding: '7px 14px', borderRadius: 20, border: `1px solid ${filter === f ? '#0a0a09' : '#ebebea'}`, background: filter === f ? '#0a0a09' : '#fff', color: filter === f ? '#fff' : '#6b7280', fontSize: 12, fontWeight: 500, cursor: 'pointer', whiteSpace: 'nowrap', textTransform: 'capitalize' }}>
                  {f === 'all' ? 'All Items' : STATUS[f]?.label}
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {filtered.map((item, i, arr) => (
                <div key={item.id} onClick={() => setSelectedItem(item)} style={{ background: '#fff', borderRadius: i === 0 ? '14px 14px 4px 4px' : i === arr.length - 1 ? '4px 4px 14px 14px' : '4px', padding: '16px', marginBottom: 1, cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                    <div style={{ width: 42, height: 42, borderRadius: 12, background: '#f4f4f2', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <div style={{ width: 10, height: 10, borderRadius: '50%', background: STATUS[item.status]?.color || '#9ca3af' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 600, color: '#0a0a09', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.name}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{item.brand} · {item.colorway} · US {item.size}</div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                        <span style={{ fontSize: 10, color: STATUS[item.status]?.color, fontWeight: 600, background: STATUS[item.status]?.bg, padding: '3px 8px', borderRadius: 20, textTransform: 'uppercase', letterSpacing: 0.5 }}>{STATUS[item.status]?.label}</span>
                        <span style={{ fontSize: 11, color: '#9ca3af' }}>{item.location}</span>
                      </div>
                    </div>
                    <div style={{ textAlign: 'right', flexShrink: 0 }}>
                      <div style={{ fontSize: 16, fontWeight: 700, color: '#0a0a09' }}>${item.price}</div>
                      <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>cost ${item.cost}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* SCAN */}
        {tab === 'scan' && (
          <div style={{ padding: '28px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            {!scanned && !actionDone && (
              <>
                <div style={{ width: 260, height: 260, borderRadius: 28, background: scanning ? '#f0fdf4' : '#fff', border: `1.5px solid ${scanning ? '#059669' : '#ebebea'}`, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginBottom: 32, position: 'relative', overflow: 'hidden', boxShadow: scanning ? '0 0 0 6px #ecfdf5' : '0 4px 24px rgba(0,0,0,0.06)', transition: 'all 0.3s' }}>
                  {[{ t: 16, l: 16, bt: true, bl: true }, { t: 16, r: 16, bt: true, br: true }, { b: 16, l: 16, bb: true, bl: true }, { b: 16, r: 16, bb: true, br: true }].map((c, i) => (
                    <div key={i} style={{ position: 'absolute', top: c.t, bottom: c.b, left: c.l, right: c.r, width: 24, height: 24, borderTop: c.bt ? '2px solid #059669' : 'none', borderLeft: c.bl ? '2px solid #059669' : 'none', borderRight: c.br ? '2px solid #059669' : 'none', borderBottom: c.bb ? '2px solid #059669' : 'none' }} />
                  ))}
                  <div style={{ textAlign: 'center' }}>
                    {scanning ? (
                      <>
                        <div style={{ width: 40, height: 40, borderRadius: '50%', border: '2px solid #059669', borderTopColor: 'transparent', margin: '0 auto 12px', animation: 'spin 0.8s linear infinite' }} />
                        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
                        <div style={{ fontSize: 12, color: '#059669', fontWeight: 500, letterSpacing: 1 }}>SCANNING</div>
                      </>
                    ) : (
                      <>
                        <svg width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="#d1d5db" strokeWidth="1.5" style={{ display: 'block', margin: '0 auto 10px' }}>
                          <rect x="3" y="3" width="5" height="5" rx="0.5"/><rect x="16" y="3" width="5" height="5" rx="0.5"/><rect x="3" y="16" width="5" height="5" rx="0.5"/>
                          <line x1="21" y1="16" x2="21" y2="21"/><line x1="16" y1="21" x2="21" y2="21"/>
                          <line x1="12" y1="3" x2="12" y2="7"/><line x1="12" y1="17" x2="12" y2="21"/>
                          <line x1="3" y1="12" x2="7" y2="12"/><line x1="17" y1="12" x2="21" y2="12"/>
                        </svg>
                        <div style={{ fontSize: 12, color: '#9ca3af' }}>Point camera at QR code</div>
                      </>
                    )}
                  </div>
                </div>
                <button onClick={simulateScan} disabled={scanning} style={{ width: '100%', maxWidth: 280, background: scanning ? '#f4f4f2' : '#0a0a09', color: scanning ? '#9ca3af' : '#fff', border: 'none', borderRadius: 14, padding: '16px', fontSize: 14, fontWeight: 500, cursor: scanning ? 'not-allowed' : 'pointer', transition: 'all 0.2s' }}>
                  {scanning ? 'Scanning...' : 'Simulate Scan'}
                </button>
                <div style={{ marginTop: 14, fontSize: 11, color: '#d1d5db', textAlign: 'center', lineHeight: 1.8 }}>In production, camera activates automatically</div>
              </>
            )}

            {scanned && !actionDone && (
              <div style={{ width: '100%' }}>
                <div style={{ background: '#fff', borderRadius: 20, padding: 22, marginBottom: 16, border: '1px solid #ebebea' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#059669' }} />
                    <span style={{ fontSize: 11, color: '#059669', fontWeight: 600, letterSpacing: 1, textTransform: 'uppercase' }}>Item Found</span>
                  </div>
                  <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 20, fontWeight: 600, color: '#0a0a09', marginBottom: 4 }}>{scanned.name}</div>
                  <div style={{ fontSize: 13, color: '#9ca3af', marginBottom: 18 }}>{scanned.brand} · {scanned.colorway}</div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {[{ l: 'Size', v: `US ${scanned.size}` }, { l: 'Price', v: `$${scanned.price}` }, { l: 'Location', v: scanned.location }, { l: 'Margin', v: `$${scanned.price - scanned.cost}` }].map(d => (
                      <div key={d.l} style={{ background: '#fafaf8', borderRadius: 10, padding: '10px 12px' }}>
                        <div style={{ fontSize: 10, color: '#9ca3af', fontWeight: 500, textTransform: 'uppercase', letterSpacing: 0.5 }}>{d.l}</div>
                        <div style={{ fontSize: 13, color: '#0a0a09', fontWeight: 600, marginTop: 3 }}>{d.v}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div style={{ fontSize: 11, color: '#9ca3af', textAlign: 'center', marginBottom: 12, fontWeight: 500, letterSpacing: 0.5, textTransform: 'uppercase' }}>Select Action</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <button onClick={() => doScanAction('sell')} style={{ background: '#0a0a09', border: 'none', borderRadius: 14, padding: '15px', color: '#fff', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Mark as Sold</button>
                  <button onClick={() => doScanAction('reserve')} style={{ background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '15px', color: '#0a0a09', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>Reserve</button>
                  <button onClick={() => setSelectedItem(scanned)} style={{ background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '15px', color: '#0a0a09', fontSize: 14, fontWeight: 500, cursor: 'pointer' }}>View Full Detail</button>
                  <button onClick={() => setScanned(null)} style={{ background: 'none', border: 'none', padding: '12px', color: '#9ca3af', fontSize: 13, cursor: 'pointer' }}>Cancel</button>
                </div>
              </div>
            )}

            {actionDone && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, paddingTop: 60 }}>
                <div style={{ width: 72, height: 72, borderRadius: '50%', background: '#0a0a09', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
                </div>
                <div style={{ fontFamily: "'Playfair Display', serif", fontSize: 22, fontWeight: 600, color: '#0a0a09' }}>
                  {actionDone === 'sell' ? 'Marked as Sold' : 'Reserved'}
                </div>
                <div style={{ fontSize: 13, color: '#9ca3af', textAlign: 'center', lineHeight: 1.7 }}>Inventory updated<br />Airtable synced</div>
              </div>
            )}
          </div>
        )}

        {/* CHAT */}
        {tab === 'chat' && (
          <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 160px)' }}>
            <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px 8px', display: 'flex', flexDirection: 'column', gap: 14 }}>
              {chat.map((m, i) => (
                <div key={i} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', gap: 10 }}>
                  {m.role === 'ai' && (
                    <div style={{ width: 28, height: 28, borderRadius: 8, background: '#0a0a09', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
                      <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#fff' }} />
                    </div>
                  )}
                  <div style={{ maxWidth: '78%', background: m.role === 'user' ? '#0a0a09' : '#fff', border: m.role === 'user' ? 'none' : '1px solid #ebebea', borderRadius: m.role === 'user' ? '18px 18px 4px 18px' : '18px 18px 18px 4px', padding: '12px 15px', fontSize: 13, color: m.role === 'user' ? '#fff' : '#0a0a09', lineHeight: 1.6, whiteSpace: 'pre-line' }}>
                    {m.text}
                  </div>
                </div>
              ))}
              <div ref={chatRef} />
            </div>
            <div style={{ padding: '8px 24px 16px', background: '#fafaf8', borderTop: '1px solid #ebebea' }}>
              <div style={{ display: 'flex', gap: 6, marginBottom: 10, overflowX: 'auto', paddingBottom: 2 }}>
                {['Available items', 'Total inventory', 'Profit margin', 'Sold items'].map(s => (
                  <button key={s} onClick={() => setMsg(s)} style={{ padding: '6px 12px', borderRadius: 20, border: '1px solid #ebebea', background: '#fff', color: '#6b7280', fontSize: 11, cursor: 'pointer', whiteSpace: 'nowrap', fontWeight: 500 }}>{s}</button>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 10 }}>
                <input value={msg} onChange={e => setMsg(e.target.value)} onKeyDown={e => e.key === 'Enter' && sendMsg()} placeholder="Ask about your inventory..." style={{ flex: 1, background: '#fff', border: '1px solid #ebebea', borderRadius: 14, padding: '13px 16px', fontSize: 13, outline: 'none', color: '#0a0a09' }} />
                <button onClick={sendMsg} style={{ width: 46, height: 46, borderRadius: 14, background: '#0a0a09', border: 'none', color: '#fff', fontSize: 18, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>↑</button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bottom nav */}
      <div style={s.nav}>
        {NAV.map(n => (
          <button key={n.id} onClick={() => setTab(n.id)} style={{ flex: 1, background: 'none', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, padding: '8px 4px', color: tab === n.id ? '#0a0a09' : '#9ca3af', transition: 'color 0.2s' }}>
            {n.icon}
            <span style={{ fontSize: 10, fontWeight: tab === n.id ? 600 : 400, letterSpacing: 0.3 }}>{n.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}