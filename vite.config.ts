import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

function pickRealValue(...candidates: Array<string | undefined>): string {
  for (const raw of candidates) {
    const cleaned = (raw || '').trim().replace(/^['"]|['"]$/g, '');
    if (!cleaned) continue;
    const upper = cleaned.toUpperCase();
    if (
      upper.startsWith('MY_') ||
      upper.startsWith('YOUR_') ||
      upper === 'PLACEHOLDER' ||
      upper.includes('REPLACE_WITH')
    ) {
      continue;
    }
    return cleaned;
  }
  return '';
}

export default defineConfig(({ mode }) => {
  const fileEnv = loadEnv(mode, process.cwd(), '');
  const env: Record<string, string | undefined> = { ...fileEnv, ...process.env };

  const isVercelBuild = env.VERCEL === '1' || Boolean(env.VERCEL_ENV);
  const publicSupabaseUrl = pickRealValue(
    env.VITE_SUPABASE_URL,
    env.NEXT_PUBLIC_SUPABASE_URL,
    env.SUPABASE_URL
  );
  const publicSupabaseAnonKey = pickRealValue(
    env.VITE_SUPABASE_PUBLISHABLE_KEY,
    env.VITE_SUPABASE_ANON_KEY,
    env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    env.SUPABASE_PUBLISHABLE_KEY,
    env.SUPABASE_ANON_KEY
  );
  const allowedStoreDomains = [
    env.VITE_ALLOWED_STORE_DOMAINS,
    env.ALLOWED_STORE_DOMAINS,
    env.VERCEL_PROJECT_PRODUCTION_URL,
    env.VERCEL_URL,
  ]
    .filter(Boolean)
    .join(',');

  return {
    define: {
      __IS_VERCEL_BUILD__: JSON.stringify(isVercelBuild),
      __PUBLIC_SUPABASE_URL__: JSON.stringify(publicSupabaseUrl),
      __PUBLIC_SUPABASE_ANON_KEY__: JSON.stringify(publicSupabaseAnonKey),
      __ALLOWED_STORE_DOMAINS__: JSON.stringify(allowedStoreDomains),
    },
    plugins: [
      react(),
      tailwindcss(),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, { recursive: true, force: true });
          }
        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
