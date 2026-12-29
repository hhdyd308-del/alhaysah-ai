# SwordGPT native application plan

This folder documents the native app work. The browser/PWA is the first working client; native packages are separate deliverables and are not built by the Cloudflare Worker.

## Supported targets (Mac is not a target)
- Windows 10/11 x64: desktop shell with a local llama.cpp runtime; WebLLM remains available in the browser.
- Android: Kotlin app using the official llama.cpp Android example as the inference integration reference.
- iPhone/iPad: SwiftUI app using llama.cpp's iOS XCFramework / SwiftUI example.
- Mac desktop: explicitly out of scope.

## Runtime strategy
- Use GGUF models with llama.cpp for native apps so each platform can load quantized models from device storage.
- Keep the same product behavior and conversation format across clients; keep model/runtime adapters platform-specific.
- No account is required. Conversation history and model files stay on-device unless the user explicitly selects a cloud provider.
- Cloud inference is optional and must never be silently selected when local inference is unavailable.

## Model strategy
- Offer small, medium, and large quantized model choices.
- Choose the default only after measuring RAM, GPU availability, thermal behavior, and response quality on real devices.
- Model file size is not the same as runtime RAM use. Show a clear storage/RAM warning before download.
- Model licenses and redistribution terms must be checked individually before bundling or mirroring weights.

## Build references
- Android implementation reference: https://github.com/ggml-org/llama.cpp/tree/master/examples/llama.android
- iOS SwiftUI implementation reference: https://github.com/ggml-org/llama.cpp/tree/master/examples/llama.swiftui
- iOS framework build guide: https://github.com/ggml-org/llama.cpp/blob/master/docs/xcframework.md

## Release gates
1. Build and launch on physical Windows, Android, and iPhone/iPad devices.
2. Test first model download, cancellation, low-storage handling, offline restart, and model switching.
3. Test Arabic, English, long prompts, streaming, chat history, and app background/foreground.
4. Verify that local mode makes no chat request to the cloud.
5. Publish signed installers/packages only after the device matrix passes.

## Current status
- Browser local inference: prototype exists on branch `swordgpt-local-rebuild`.
- Model picker: added for Qwen2.5 0.5B / 1.5B / 3B WebLLM builds.
- Native Windows, Android, and iOS packages: planned, not yet implemented or tested.
