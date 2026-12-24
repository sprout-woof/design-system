import { globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { defineConfig } from 'vite';
import { catalogSource, catalogTypes } from './scripts/figma/output/catalog.mjs';

// examples/figma/<project>/<file key>/<Page>/index.ts is imported as @sprout-woof/design-system/<project>/<Page>.
const pages = globSync('examples/figma/*/*/*/index.ts').sort().map((file) => {
  const [project, fileKey, page] = file.split(/[\\/]/).slice(2);
  return {
    file: resolve(file),
    manifest: JSON.parse(readFileSync(resolve(dirname(file), 'manifest.json'), 'utf8')),
    entry: `components/${project}/${page}/index`,
    types: `${project}/${fileKey}/${page}/index.js`,
  };
});
const CATALOG = 'virtual:catalog';

export default defineConfig({
  build: {
    lib: {
      entry: { ...Object.fromEntries(pages.map(({ entry, file }) => [entry, file])), catalog: CATALOG },
      formats: ['es'],
      fileName: (_, entry) => `${entry}.js`,
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: ['react', 'react/jsx-runtime'],
    },
  },
  plugins: [{
    name: 'catalog',
    // Vite makes library entries absolute paths.
    resolveId: (id) => id.endsWith(CATALOG) ? `\0${CATALOG}` : null,
    load: (id) => id === `\0${CATALOG}` ? catalogSource(pages) : null,
  }, {
    // tsc writes dist/types with the file key in the path; these files leave it out.
    name: 'package-types',
    generateBundle() {
      for (const { entry, types } of pages) {
        this.emitFile({ type: 'asset', fileName: `${entry}.d.ts`, source: `export * from '../../../types/${types}';\n` });
      }
      this.emitFile({ type: 'asset', fileName: 'catalog.d.ts', source: catalogTypes });
    },
  }],
});
