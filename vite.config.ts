import { globSync } from 'node:fs';
import { defineConfig } from 'vite';

// examples/figma/<project>/<file key>/<Page>/index.ts is imported as @sprout-woof/design-system/<project>/<Page>.
const pages = globSync('examples/figma/*/*/*/index.ts').map((file) => {
  const [project, fileKey, page] = file.split(/[\\/]/).slice(2);
  return { file, entry: `${project}/${page}/index`, types: `${project}/${fileKey}/${page}/index.js` };
});

export default defineConfig({
  build: {
    lib: {
      entry: Object.fromEntries(pages.map(({ entry, file }) => [entry, file])),
      formats: ['es'],
      fileName: (_, entry) => `components/${entry}.js`,
      cssFileName: 'styles',
    },
    rolldownOptions: {
      external: ['react', 'react/jsx-runtime'],
    },
  },
  plugins: [{
    // tsc writes dist/types with the file key in the path; these files leave it out.
    name: 'page-types',
    generateBundle() {
      for (const { entry, types } of pages) {
        this.emitFile({ type: 'asset', fileName: `components/${entry}.d.ts`, source: `export * from '../../../types/${types}';\n` });
      }
    },
  }],
});
