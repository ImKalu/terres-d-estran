// Le strict nécessaire du protocole WebSocket (RFC 6455) pour Node, sans dépendance : messages texte, ping, fermeture.
import { createHash } from 'node:crypto';

const MAX = 32 * 1024; // un joueur n'envoie que de petites actions

const trame = (code, contenu) => {
  const n = contenu.length;
  const tete = n < 126 ? Buffer.from([0x80 | code, n]) : n < 65536 ? Buffer.from([0x80 | code, 126, n >> 8, n & 255]) : Buffer.alloc(10);
  if (n >= 65536) { tete[0] = 0x80 | code; tete[1] = 127; tete.writeBigUInt64BE(BigInt(n), 2); }
  return Buffer.concat([tete, contenu]);
};

// surMessage(texte), surFin(). Renvoie { envoyer(texte), fermer(code, motif) }, ou null si la demande est invalide.
export function accepter(req, prise, tete, surMessage, surFin) {
  const cle = req.headers['sec-websocket-key'];
  if (!cle || req.headers.upgrade?.toLowerCase() !== 'websocket') { prise.destroy(); return null; }
  const reponse = createHash('sha1').update(`${cle}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
  prise.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${reponse}\r\n\r\n`);
  prise.setNoDelay(true);
  prise.setTimeout(0);
  let recu = Buffer.alloc(0);
  let morceaux = [];
  let finie = false;
  const finir = () => { if (!finie) { finie = true; prise.destroy(); surFin(); } };
  const ecrire = (code, contenu) => { if (!finie && prise.writable) prise.write(trame(code, contenu)); };
  const lire = (bloc) => {
    recu = Buffer.concat([recu, bloc]);
    while (!finie && recu.length >= 2) {
      const [a, b] = recu;
      let n = b & 127;
      let debut = 2;
      if (n === 126) { if (recu.length < 4) return; n = recu.readUInt16BE(2); debut = 4; }
      if (n === 127 || n > MAX || !(b & 128)) { finir(); return; } // trop long, ou non masqué : ce n'est pas un navigateur
      if (recu.length < debut + 4 + n) return;
      const masque = recu.subarray(debut, debut + 4);
      const contenu = Buffer.from(recu.subarray(debut + 4, debut + 4 + n));
      for (let i = 0; i < n; i++) contenu[i] ^= masque[i & 3];
      recu = recu.subarray(debut + 4 + n);
      const code = a & 15;
      if (code === 8) { ecrire(8, contenu.subarray(0, 2)); finir(); return; }
      if (code === 9) { ecrire(10, contenu); continue; }
      if (code === 10) continue;
      morceaux.push(contenu);
      if (morceaux.reduce((s, m) => s + m.length, 0) > MAX) { finir(); return; }
      if (a & 128) { const texte = Buffer.concat(morceaux).toString('utf8'); morceaux = []; surMessage(texte); }
    }
  };
  prise.on('data', lire);
  prise.on('error', finir);
  prise.on('close', finir);
  prise.on('end', finir);
  if (tete?.length) lire(tete);
  return {
    envoyer: (texte) => ecrire(1, Buffer.from(texte)),
    fermer(code, motif = '') { const c = Buffer.alloc(2); c.writeUInt16BE(code); ecrire(8, Buffer.concat([c, Buffer.from(motif)])); setTimeout(finir, 300); },
  };
}
