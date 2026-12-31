// Preloaded only by the fork's test processes, including seed and next start.
// Keep the suites' scripted embedders usable but never start a real pipeline.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, next) {
    if (/(^|\/)(@huggingface\/transformers|onnxruntime-node)([-/]|$)/.test(specifier)) {
      throw new Error("Model runtime disabled during Phase F acceptance");
    }
    return next(specifier, context);
  },
});

if (process.env.PHASE_F_BROWSER === "1") {
  // Route bundles share this failure with instrumentation. A language change
  // normally clears it and starts a new background download.
  const failure = { at: Date.now(), failures: 1, permanent: true, error: new Error("Offline browser test") };
  Object.defineProperty(globalThis, "__odmEmbedderFailure", { get: () => failure, set: () => {} });
}
