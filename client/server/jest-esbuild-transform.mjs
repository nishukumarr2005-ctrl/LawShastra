import { transformSync } from 'esbuild'

// Minimal Babel-free TypeScript transform for Jest. esbuild is already a
// transitive dependency of Wrangler and understands the generated Prisma TS.
export default {
  process(sourceText, sourcePath) {
    const result = transformSync(sourceText, {
      loader: 'ts',
      format: 'esm',
      target: 'node20',
      sourcemap: 'inline',
      sourcefile: sourcePath,
    })

    return { code: result.code }
  },
}
