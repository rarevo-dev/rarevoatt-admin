# RarevoAtt Admin

Next.js admin dashboard plus the public `/download` page for the employee app.

```
npm ci && npm run dev   # proxies /api to localhost:4000
```
Production: Docker image, served behind Caddy with `/api` and `/ws` routed to the backend.
