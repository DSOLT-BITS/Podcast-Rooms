import join from '../api/join.js';
import createRoom from '../api/create-room.js';
import endRoom from '../api/end-room.js';
import joinCode from '../api/join-code.js';

const routes = new Map([
  ['/api/join', join],
  ['/api/join-code', joinCode],
  ['/api/create-room', createRoom],
  ['/api/end-room', endRoom]
]);
const maxBodyBytes = 16 * 1024;

export async function devApiMiddleware(req, res, next) {
  const handler = routes.get(req.url.split('?')[0]);
  if (!handler) return next();

  res.status = (code) => { res.statusCode = code; return res; };
  res.json = (value) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify(value));
    return res;
  };
  res.setHeader('Cache-Control', 'no-store');

  try {
    if (req.method === 'POST') {
      const chunks = [];
      let size = 0;
      let tooLarge = false;
      for await (const chunk of req) {
        size += chunk.length;
        if (size > maxBodyBytes) {
          tooLarge = true;
        } else {
          chunks.push(chunk);
        }
      }
      if (tooLarge) return res.status(413).json({ error: 'Request is too large.' });
      try {
        req.body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch (error) {
        if (!(error instanceof SyntaxError)) throw error;
        return res.status(400).json({ error: 'Request must contain valid JSON.' });
      }
    }
    await handler(req, res);
  } catch (error) {
    console.error('Local room API failed:', error);
    if (!res.headersSent) res.status(500).json({ error: 'Local room service failed. Check the server logs.' });
    else res.destroy(error);
  }
}
