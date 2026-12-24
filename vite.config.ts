import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// Amplify Gen 3 gives the build these two. Both are safe in a browser: row level security
// protects the data. Without them the app is demo and "this browser" only.
const backendUrl = process.env.AMPLIFY_BACKEND_URL ?? ''
const publishableKey = process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY ?? ''

// amplify.jsonc has no setting for response headers, so the policy goes in the page.
const csp = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "font-src 'self' data:",
  "img-src 'self'",
  `connect-src ${backendUrl ? `'self' ${new URL(backendUrl).origin}` : "'none'"}`,
  "base-uri 'none'",
  "form-action 'none'",
].join('; ')

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'csp',
      apply: 'build',
      transformIndexHtml: () => [
        { tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: csp }, injectTo: 'head-prepend' },
      ],
    },
  ],
  define: {
    'import.meta.env.AMPLIFY_BACKEND_URL': JSON.stringify(backendUrl),
    'import.meta.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY': JSON.stringify(publishableKey),
  },
  test: { include: ['tests/**/*.test.ts'] },
})
