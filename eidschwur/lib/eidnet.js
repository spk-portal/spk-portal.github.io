// EIDSCHWUR – Online-Koop (bis 6 Spieler) über PeerJS / WebRTC
(function () {
  var PREFIX = 'eidschwur-v2-';
  var peer = null, conns = [null, null, null, null, null, null], hostConn = null, isHost = false;
  function toUnity(type, slot, payload) {
    try { if (window.unityInstance) window.unityInstance.SendMessage('EidNet', 'OnJS', type + '|' + slot + '|' + (payload || '')); } catch (e) { console.warn(e); }
  }
  function freeSlot() { for (var i = 1; i < 6; i++) if (!conns[i]) return i; return -1; }
  function wire(conn, slot) {
    conn.on('data', function (d) { toUnity('msg', slot, String(d)); });
    conn.on('close', function () { if (isHost) { if (conns[slot] === conn) { conns[slot] = null; toUnity('leave', slot, ''); } } else toUnity('lost', 0, ''); });
    conn.on('error', function (e) { console.warn('conn', e); });
  }
  window.EidNetJS = {
    host: function (code, name) {
      this.leave(); isHost = true;
      peer = new Peer(PREFIX + code);
      peer.on('open', function () { toUnity('hosted', 0, code); });
      peer.on('error', function (e) { toUnity('err', 0, e.type === 'unavailable-id' ? 'Dieser Code ist schon vergeben' : ('Netzwerkfehler: ' + e.type)); });
      peer.on('connection', function (conn) {
        var s = freeSlot();
        if (s < 0) { conn.on('open', function () { conn.send('full'); setTimeout(function () { conn.close(); }, 300); }); return; }
        conns[s] = conn;
        conn.on('open', function () { toUnity('join', s, ''); });
        wire(conn, s);
      });
    },
    join: function (code, name) {
      this.leave(); isHost = false;
      peer = new Peer();
      peer.on('open', function () {
        hostConn = peer.connect(PREFIX + code, { reliable: true, serialization: 'raw' });
        hostConn.on('open', function () { toUnity('connected', 0, ''); });
        wire(hostConn, 0);
      });
      peer.on('error', function (e) { toUnity('err', 0, e.type === 'peer-unavailable' ? 'Spiel nicht gefunden – Code prüfen' : ('Netzwerkfehler: ' + e.type)); });
    },
    send: function (to, msg) {
      try {
        if (isHost) {
          if (to < 0) { for (var i = 1; i < 6; i++) if (conns[i] && conns[i].open) conns[i].send(msg); }
          else if (conns[to] && conns[to].open) conns[to].send(msg);
        } else if (hostConn && hostConn.open) hostConn.send(msg);
      } catch (e) { console.warn(e); }
    },
    leave: function () {
      try { for (var i = 0; i < 6; i++) if (conns[i]) conns[i].close(); if (hostConn) hostConn.close(); if (peer) peer.destroy(); } catch (e) { }
      conns = [null, null, null, null, null, null]; hostConn = null; peer = null;
    }
  };
})();
