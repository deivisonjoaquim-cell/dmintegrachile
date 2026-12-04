let cachedApp = null;
let bootError = null;

async function loadApp() {
  if (cachedApp) return cachedApp;
  if (bootError) throw bootError;
  try {
    const mod = await import('./_serverBundle.mjs');
    cachedApp = mod.default;
    if (typeof cachedApp !== 'function') {
      throw new Error('Express app default export not found in _serverBundle.mjs');
    }
    return cachedApp;
  } catch (err) {
    bootError = err;
    console.error('[Vercel API Boot Error]', err);
    throw err;
  }
}

export default function handler(req, res) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    res.once('finish', finish);
    res.once('close', finish);

    loadApp()
      .then((app) => {
        app(req, res, (err) => {
          if (err && !res.headersSent) {
            console.error('[Vercel API Express Error]', err);
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(
              JSON.stringify({
                ok: false,
                stage: 'express_error',
                error: err instanceof Error ? err.message : 'Erro interno da API.',
              }),
            );
          }
          finish();
        });
      })
      .catch((err) => {
        if (!res.headersSent) {
          const message = err instanceof Error ? err.message : String(err || 'Erro ao inicializar API');
          res.statusCode = 500;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(
            JSON.stringify({
              ok: false,
              stage: 'api_boot',
              error: message,
            }),
          );
        }
        finish();
      });
  });
}
