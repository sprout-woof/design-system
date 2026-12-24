import { globSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

// examples/react/ui/<name>.tsx is imported as @sprout-woof/design-system/react/<name>.
const components = globSync('examples/react/ui/*.tsx').sort().map((file) => [`ui/${basename(file, '.tsx')}`, resolve(file)]);

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'dist/react',
    lib: {
      entry: { ...Object.fromEntries(components), index: resolve('examples/react/package/index.tsx') },
      formats: ['es'],
      fileName: (_, entry) => `${entry}.js`,
      cssFileName: 'styles',
    },
    // npm packages stay imports, so the app has one copy of each.
    rolldownOptions: { external: (id) => !/^[./\0]|^[A-Za-z]:/.test(id) },
  },
  plugins: [tailwindcss(), {
    // The copied components stay as shadcn/ui wrote them; only the package lets a scope reach their parts.
    name: 'design-scope',
    enforce: 'pre',
    transform(code, id) {
      if (!/\/examples\/react\/ui\/[a-z0-9-]+\.tsx$/.test(id)) return null;
      let changed = code.replace(/(\s)data-slot=/g, '$1data-scope={useScope()} data-slot=');
      if (id.endsWith('/sonner.tsx')) {
        if (!changed.includes('className="toaster group"')) throw new Error('sonner.tsx: cannot find where to put the scope');
        changed = changed.replace('className="toaster group"', 'className={`toaster group scope-${useScope()}`}');
      }
      return changed === code ? null : { code: `${changed}\nimport { useScope } from '../package/scope';\n`, map: null };
    },
  }],
});
