# Inkwell frontend

React 19 + Vite client for [Inkwell](../README.md).

```bash
npm ci
cp .env.example .env   # set VITE_API_URL
npm run dev
```

Scripts: `npm run dev`, `npm run build`, `npm run preview`, `npm run lint`,
`npm test`, `npm run format`.

Deployment uses Vercel with this folder as the root directory. See the root
[README](../README.md#43-frontend-on-vercel) for environment variables and the
deploy order. UI conventions live in [`DESIGN.md`](../DESIGN.md).
