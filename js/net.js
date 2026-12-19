// WebRTC / PeerJS P2P Multiplayer Manager for Pollo Quest
window.NET = (() => {
  const PREFIX = 'polloquest-v1-';
  const PEER_CONFIG = {
    debug: 0,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' }
      ]
    }
  };

  let peer = null;
  let conn = null;
  let role = 'solo'; // 'solo' | 'host' | 'guest'
  let roomCode = '';
  let handlers = {};

  function randomCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  function emit(name, payload) {
    if (handlers[name]) handlers[name](payload);
  }

  function cleanup() {
    try { if (conn) conn.close(); } catch (_) {}
    try { if (peer) peer.destroy(); } catch (_) {}
    conn = null;
    peer = null;
    role = 'solo';
    roomCode = '';
  }

  function setupConnection(c) {
    conn = c;
    c.on('open', () => {
      emit('connected', { role, roomCode });
    });
    c.on('data', (data) => {
      emit('message', data);
    });
    c.on('close', () => {
      conn = null;
      emit('disconnected', { role });
    });
    c.on('error', (err) => {
      emit('error', err?.message || 'Error de conexión P2P');
    });
  }

  function createRoom(callbacks = {}) {
    cleanup();
    handlers = callbacks;
    if (typeof window.Peer === 'undefined') {
      emit('error', 'No se pudo cargar PeerJS. Revisa tu conexión a internet.');
      return;
    }

    role = 'host';
    roomCode = randomCode();
    const peerId = PREFIX + roomCode;

    peer = new window.Peer(peerId, PEER_CONFIG);

    peer.on('open', () => {
      emit('ready', { role: 'host', roomCode });
    });

    peer.on('connection', (incoming) => {
      // Only allow 1 friend (2-player co-op)
      if (conn && conn.open) {
        incoming.on('open', () => {
          incoming.send({ type: 'full' });
          setTimeout(() => incoming.close(), 200);
        });
        return;
      }
      setupConnection(incoming);
    });

    peer.on('error', (err) => {
      if (err.type === 'unavailable-id') {
        // Rare collision, retry with new code
        createRoom(callbacks);
        return;
      }
      emit('error', `Error de red (${err.type || 'desconocido'})`);
    });
  }

  function joinRoom(codeRaw, callbacks = {}) {
    cleanup();
    handlers = callbacks;
    if (typeof window.Peer === 'undefined') {
      emit('error', 'No se pudo cargar PeerJS. Revisa tu conexión a internet.');
      return;
    }

    const clean = String(codeRaw || '').replace(/[^0-9A-Za-z]/g, '').slice(-6);
    if (!clean) {
      emit('error', 'Escribe un código de sala válido.');
      return;
    }

    role = 'guest';
    roomCode = clean;
    const hostPeerId = PREFIX + clean;

    peer = new window.Peer(PEER_CONFIG);
    let opened = false;

    const timeout = setTimeout(() => {
      if (!opened) {
        emit('error', 'No se encontró la sala o tardó demasiado. Verifica el código.');
        cleanup();
      }
    }, 10000);

    peer.on('open', () => {
      const c = peer.connect(hostPeerId, { reliable: true });
      setupConnection(c);
      c.on('open', () => {
        opened = true;
        clearTimeout(timeout);
        emit('ready', { role: 'guest', roomCode });
      });
    });

    peer.on('error', (err) => {
      clearTimeout(timeout);
      if (err.type === 'peer-unavailable') {
        emit('error', `La sala ${clean} no existe o el host cerró el juego.`);
      } else {
        emit('error', `Error al conectar (${err.type || 'red'}).`);
      }
    });
  }

  function send(msg) {
    if (conn && conn.open) {
      try {
        conn.send(msg);
      } catch (_) {}
    }
  }

  return {
    createRoom,
    joinRoom,
    send,
    cleanup,
    getRole: () => role,
    getRoomCode: () => roomCode,
    isConnected: () => !!(conn && conn.open)
  };
})();
