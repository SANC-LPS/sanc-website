# Vendored files for automatic word timing

Copied unmodified from npm so the page does not depend on a third-party CDN:

- `transformers.min.js` - `@huggingface/transformers` 4.3.2 (Apache-2.0, see `LICENSE-transformers.txt`), file `dist/transformers.min.js`.
- `ort-wasm-simd-threaded.mjs` and `ort-wasm-simd-threaded.wasm` - `onnxruntime-web` 1.31.0-dev.20260914-8d85527a0 (MIT), from `dist/`. This is the CPU/WebAssembly build the library asks for.

The speech models (`Xenova/whisper-tiny.en`, `Xenova/whisper-base.en`) are not stored here; the phone downloads them from huggingface.co the first time and caches them.

To update: `npm i @huggingface/transformers@<version>` in a scratch folder, copy the same three files, and re-run the automatic timing on a test song.
