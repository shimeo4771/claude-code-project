/* Browser-to-browser rooms. The PeerJS cloud server introduces the two pages to each
   other by room code; after that the game data goes directly between them (WebRTC).
   Each page keeps one "presence" object, and the other side always gets the latest one. */
window.PoolRoom = (() => {
  const PREFIX = 'billiards-taisen-v2-';
  const options = window.POOL_PEER_OPTIONS || {};
  const wait = ms => new Promise(f => setTimeout(f, ms));

  // Resolves to an open Peer, or null when the room code is already taken.
  function openPeer(id) {
    return new Promise((ok, no) => {
      const p = id ? new Peer(id, options) : new Peer(options);
      const t = setTimeout(() => { p.destroy(); no(new Error('timeout')); }, 15000);
      p.once('open', () => { clearTimeout(t); ok(p); });
      p.on('error', e => {
        if (p.open) return;
        clearTimeout(t); p.destroy();
        if (e.type === 'unavailable-id') ok(null); else no(e);
      });
    });
  }

  // view(mine, theirs), if given, decides what each connected page may see of our presence.
  async function join(name, { host, resume, view } = {}) {
    const id = PREFIX + name;
    let peer = await openPeer(host ? id : undefined);
    // After a reload the server can hold the old code for a while.
    for (let i = 0; host && resume && !peer && i < 20; i++) { await wait(3000); peer = await openPeer(id); }
    if (!peer) return null;

    const links = new Map(), listeners = [];
    let mine = {}, dead = false, timer = null, lastTick = Date.now(), dialing = null;
    const room = { state: 'connecting' };
    const list = () => [...links.values()].filter(l => l.presence).map(l => ({ peer: l.c.peer, sameTab: false, kind: 'viewer', presence: l.presence }));
    const tell = () => { const peers = list(); for (const f of listeners) f({ peers }); };
    const post = (c, m) => { if (c.open) try { c.send(m); } catch {} };
    const show = l => post(l.c, { p: view ? view(mine, l.presence) : mine });
    const flush = () => { timer = null; for (const l of links.values()) show(l); };

    function drop(c) { if (!links.delete(c)) return; try { c.close(); } catch {} if (!dead) { tell(); if (!host) setTimeout(dial, 1000); } }
    function attach(c) {
      c.on('open', () => { if (dead) return c.close(); if (dialing === c) dialing = null; room.state = 'open'; const l = { c, presence: null, seen: Date.now() }; links.set(c, l); show(l); });
      c.on('data', m => {
        const l = links.get(c); if (dead || !l || !m || typeof m !== 'object') return;
        l.seen = Date.now();
        if (m.ping) post(c, { pong: 1 });
        if (m.p && typeof m.p === 'object') { l.presence = m.p; tell(); }
      });
      c.on('close', () => drop(c)); c.on('error', () => drop(c));
    }
    function dial() {
      if (dead || host || dialing || links.size) return;
      if (peer.disconnected) { setTimeout(dial, 1500); return; }
      const c = dialing = peer.connect(id, { reliable: true, serialization: 'json' });
      if (!c) { dialing = null; setTimeout(dial, 1500); return; }
      attach(c);
      setTimeout(() => { if (dialing === c) { dialing = null; try { c.close(); } catch {} dial(); } }, 12000);
    }

    peer.on('connection', c => { if (host && links.size < 8) attach(c); else c.close(); });
    peer.on('error', e => {
      if (e.type === 'peer-unavailable') { if (room.state !== 'open') room.state = 'missing'; try { dialing?.close(); } catch {} dialing = null; setTimeout(dial, 2000); }
    });
    const reconnect = () => { if (!dead && !peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch {} };
    peer.on('disconnected', () => setTimeout(reconnect, 1000));
    const beat = setInterval(() => {
      const now = Date.now(), slept = now - lastTick > 5000; lastTick = now;
      reconnect();
      for (const l of [...links.values()]) { if (slept) l.seen = now; if (now - l.seen > 10000) drop(l.c); else post(l.c, { ping: 1 }); }
    }, 2000);
    const wake = () => { if (!document.hidden) reconnect(); };
    document.addEventListener('visibilitychange', wake);
    const bye = () => peer.destroy();
    addEventListener('pagehide', bye);
    dial();

    return Object.assign(room, {
      peers: list,
      onPeers(f) { listeners.push(f); setTimeout(() => { if (!dead) f({ peers: list() }); }, 0); },
      async presence(patch) {
        mine = { ...mine }; for (const k in patch) if (patch[k] === null) delete mine[k]; else mine[k] = patch[k];
        timer ??= setTimeout(flush, 30);
      },
      async leave() { dead = true; clearInterval(beat); document.removeEventListener('visibilitychange', wake); removeEventListener('pagehide', bye); listeners.length = 0; peer.destroy(); },
    });
  }
  return { join, peers: () => [], onPeers() {}, async presence() {} };
})();
