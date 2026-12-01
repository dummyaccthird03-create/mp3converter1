const expoTransformer = require('@expo/metro-config/build/babel-transformer');

// ffmpeg.wasm's web worker loads the core with `import(/* @vite-ignore */ url)`.
// Metro only honors `@metro-ignore` / `webpackIgnore: true` magic comments and
// otherwise rejects dynamic imports whose argument is not a string literal.
// This plugin rewrites imports already marked `@vite-ignore` to also carry
// `@metro-ignore`, so Metro leaves them as runtime `import()` calls (valid in a
// module worker) instead of failing the web bundle.
const addMetroIgnore = ({ types: t }) => ({
  visitor: {
    CallExpression(path) {
      const { node } = path;
      if (!t.isImport(node.callee)) return;
      const firstArg = node.arguments[0];
      const comments = [
        ...(node.leadingComments || []),
        ...(node.innerComments || []),
        ...(node.trailingComments || []),
        ...(firstArg && firstArg.leadingComments ? firstArg.leadingComments : []),
      ];
      const hasViteIgnore = comments.some((c) => c.value.includes('@vite-ignore'));
      const hasMetroIgnore = comments.some((c) => c.value.includes('@metro-ignore'));
      if (!hasViteIgnore || hasMetroIgnore) return;
      node.innerComments = [
        ...(node.innerComments || []),
        { type: 'CommentBlock', value: ' @metro-ignore ' },
      ];
    },
  },
});

function transform(opts) {
  return expoTransformer.transform({
    ...opts,
    plugins: [...(opts.plugins || []), addMetroIgnore],
  });
}

function getCacheKey(options) {
  return `${expoTransformer.getCacheKey(options)}::metro-ignore-v1`;
}

module.exports = {
  transform,
  getCacheKey,
  isDefaultConfig: expoTransformer.isDefaultConfig,
};