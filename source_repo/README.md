Launcx Proxy + Inject DOM (deployable)

Contents:
- server.js            -> Express proxy that forwards to Launcx /api/v1/payments
- package.json
- .env.example
- public/index.html    -> Demo page (has inject script)
- public/autodepo.html -> iframe page (optional)
- ecosystem.config.js  -> PM2 config
- Dockerfile
- nginx_snippet.txt

Quickstart:
1) copy repo to server
2) set env vars (LAUNCX_API_KEY, LAUNCX_ENV, PORT)
3) npm i
4) node server.js  OR pm2 start ecosystem.config.js  OR docker build/run

Testing:
- Open http://localhost:3000/ and click INSTANT DEPO (demo) to create embed transaction and view QR popup.
- Check http://localhost:3000/proxy/health

Security notes:
- Keep LAUNCX_API_KEY secret (don't put in frontend)
- Limit CORS_ORIGINS in production
- Persist orderId/playerId/price to DB for reconciliation
