import adminHandler from './api/admin';
import journeyHandler from './api/journey';
import raceHandler from "./api/race";
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vitest/config';
import {loadEnv, type Plugin} from 'vite';
import { PAGES, sitemap, withMeta } from './src/site/meta';
import { AVENUE_PAGES, LOOK, LOOKS } from './src/site/look';
import { workById } from './src/site/avenue/work';
import PICS from './src/site/avenue/pics.json';

/** A project page's cover, asked for by the page itself so it comes down with the app instead of after it: it's the
 *  biggest thing on the first screen. The same cuts and sizes the cover asks for (avenue/Pic.tsx, Project.tsx). */
const coverPreload = (path: string | null) => {
  if (LOOK === 'tahoe' && path === '/projects/ai-teammate') return '';
  // The hero's still, and the painted layers its water is drawn between (src/site/tahoe/lake/shore.ts). Phones get the tall one.
  if (LOOK === 'tahoe' && path === '/') return [
    '<link rel="preload" as="image" href="/tahoe/shore.webp" media="(min-aspect-ratio: 82001/100000)" fetchpriority="high" />',
    '<link rel="preload" as="image" href="/tahoe/shore-tall.webp" media="(max-aspect-ratio: 82/100)" fetchpriority="high" />',
  ].map(tag => `    ${tag}\n`).join('') + '  ';
  const id = AVENUE_PAGES && path?.match(/^\/projects\/([\w-]+)$/)?.[1];
  const img = id ? workById(id)?.img : undefined;
  const cut = img ? (PICS as Record<string, { widths: number[] }>)[img] : undefined;
  if (!img || !cut) return '';
  const set = cut.widths.map(w => `${img.replace(/\.(jpe?g|png)$/, `.${w}.avif`)} ${w}w`).join(', ');
  return `    <link rel="preload" as="image" type="image/avif" imagesrcset="${set}" imagesizes="(max-width: 1680px) 100vw, 1680px" fetchpriority="high" />\n  `;
};

// Use the same first-screen preloads locally that sitePages emits for production.
const tahoePreview = (): Plugin => ({
  name: 'tahoe-preview',
  apply: 'serve',
  transformIndexHtml(html, ctx) {
    const path = (ctx.originalUrl ?? ctx.path).split('?')[0];
    if (LOOK !== 'tahoe' || (path !== '/' && path !== '/index.html')) return;
    const fonts = [
      '/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2',
      '/node_modules/@fontsource-variable/hanken-grotesk/files/hanken-grotesk-latin-wght-normal.woff2',
    ];
    return html.replace('[/* home-fonts */]', JSON.stringify(fonts))
      .replace('</head>', coverPreload('/') + '</head>');
  },
});

/** Writes a copy of index.html for every page of the site with its own title, description, address and picture
 *  (src/site/meta.ts), the not-found page the host serves for unknown addresses, and the sitemap. */
const sitePages = (): Plugin => ({
  name: 'site-pages',
  apply: 'build',
  enforce: 'post',
  generateBundle(_, bundle) {
    const index = bundle['index.html'];
    if (!index || index.type !== 'asset') throw new Error('site-pages: no index.html in the build');
    const html = String(index.source);
    // The home's first screen in the look it wears (src/site/look.ts): the faces its headline is lettered in, and its
    // page chunk with that chunk's stylesheet. Handed to the route script in index.html, which preloads them on the
    // home page only (the faces on Dervo's page too), so they come down alongside the app instead of after it: without
    // this the name started dropping in a fallback face and jumped when the real one landed. /work, /next and the rest
    // get this file too and don't use them.
    const look = LOOKS[LOOK];
    const font = (re: RegExp) => Object.keys(bundle).find(f => re.test(f));
    const faces = (list: RegExp[]) => list.map(font).filter(Boolean).map(f => JSON.stringify(`/${f}`));
    const fonts = faces(look.fonts), pageFonts = faces(look.pageFonts ?? look.fonts);
    // Rollup can omit the facade when a lazy chunk also imports from the home's.
    const home = Object.values(bundle).find(c => c.type === 'chunk' &&
      (c.facadeModuleId?.endsWith(look.home) || (c.isDynamicEntry && c.moduleIds.some(id => id.endsWith(look.home)))));
    if (!home || home.type !== 'chunk') throw new Error(`site-pages: no chunk for ${look.home}`);
    // A chunk, the chunks it imports, and the stylesheets any of them bring.
    const withCss = (c: typeof home) => {
      const files = [c.fileName, ...c.imports];
      const css = files.flatMap(f => { const x = bundle[f]; return x?.type === 'chunk' ? [...(x.viteMetadata?.importedCss ?? [])] : []; });
      return [...files, ...new Set(css.filter(f => !html.includes(`/${f}`)))];
    };
    const chunks = withCss(home).map(f => JSON.stringify(`/${f}`));
    // The avenue's project page, for the project pages (the other looks' pages bring their own).
    const project = AVENUE_PAGES ? Object.values(bundle).find(c => c.type === 'chunk' && c.facadeModuleId?.endsWith('src/site/avenue/Project.tsx')) : undefined;
    const projectChunks = project && project.type === 'chunk' ? withCss(project).map(f => JSON.stringify(`/${f}`)) : [];
    for (const hole of ['[/* home-fonts */]', '[/* page-fonts */]', '[/* home-chunks */]', '[/* project-chunks */]', "/* home-paper */'#f6f3ec'", '/* look-404 */false']) {
      if (!html.includes(hole)) throw new Error(`site-pages: no ${hole} in index.html`);
    }
    for (const page of PAGES) {
      const source = withMeta(html, page).replace('</head>', `${coverPreload(page.path)}</head>`).replace('[/* home-fonts */]', `[${fonts.join(', ')}]`).replace('[/* page-fonts */]', `[${pageFonts.join(', ')}]`)
        .replace('[/* home-chunks */]', `[${chunks.join(', ')}]`).replace('[/* project-chunks */]', `[${projectChunks.join(', ')}]`).replace("/* home-paper */'#f6f3ec'", JSON.stringify(look.paper))
        .replace('/* look-404 */false', String(LOOK === 'block' || AVENUE_PAGES));
      if (page.file === 'index.html') {
        // A static host serves these before React resolves the original routes.
        for (const name of ['drive', 'work', 'next', 'lakeside', 'projects']) {
          this.emitFile({ type:'asset', fileName:name+'.html', source });
        }
        index.source = LOOK === 'tahoe' ? source.replace('</body>', `<noscript>
          <main style="min-height:100svh;box-sizing:border-box;background:#faf7ef url(/tahoe/shore.webp) right bottom/cover;color:#101f34;padding:9vw 6vw">
            <section style="max-width:34rem;font:18px/1.5 system-ui">
              <h1 style="font:normal 3.5rem/1 Georgia,serif;margin:0 0 1rem">Bryce Rambach</h1>
              <p>Founding Engineer at <a href="https://www.benchmarksports.com/">Benchmark Motion</a>.</p>
              <p>I work on 3D swing tracking in Irvine. I also founded <a href="https://velenic.com">Velenic</a>.</p>
              <p><a href="mailto:bryce.rambach@gmail.com">bryce.rambach@gmail.com</a></p>
              <p>Turn on JavaScript to explore the case studies and demos.</p>
            </section>
          </main></noscript></body>`) : source;
      }
      else this.emitFile({ type: 'asset', fileName: page.file, source });
    }
    this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemap() });
  },
});

export default defineConfig(({mode})=>{
  const local=loadEnv(mode,process.cwd(),'');
  for(const key of ['RACE_KV_REST_API_URL','RACE_KV_REST_API_TOKEN','UPSTASH_REDIS_REST_URL','UPSTASH_REDIS_REST_TOKEN','KV_REST_API_URL','KV_REST_API_TOKEN']){
    if(local[key]&&!process.env[key])process.env[key]=local[key];
  }
  return {
  // Lines in src/site/voice.ts marked draft are guesses for Bryce to confirm. They show in dev, tests and Vercel
  // previews, and never in a production build, so merging can't publish one.
  define: { __DRAFTS__: JSON.stringify(mode !== 'production' || process.env.VERCEL_ENV === 'preview') },
  plugins: [react(), tailwindcss(), tahoePreview(), sitePages(), {name:"local-race-api",configureServer(server){server.middlewares.use("/api/race",raceHandler);server.middlewares.use("/api/admin",adminHandler);server.middlewares.use("/api/journey",journeyHandler);},configurePreviewServer(server){server.middlewares.use("/api/race",raceHandler);server.middlewares.use("/api/admin",adminHandler);server.middlewares.use("/api/journey",journeyHandler);}}],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test-setup.ts',
    globals: true,
    css: false,
    passWithNoTests: true,
  },
};
});
