# Notices

GPT Live Voice is an independent fork maintained by
[xavsbl](https://github.com/xavsbl/hermes-gpt-live-voices). It is based on
[Synero’s hermes-live-voice](https://github.com/Synero/hermes-live-voice)
under the MIT License. See `LICENSE` for the original copyright notice.
GPT Live Voice is not an official OpenAI product.

## Third-party code

This plugin bundles a fallback copy of parts of **hermes-talk**
(https://github.com/TheSmokeDev/hermes-talk), by TheSmokeDev and contributors,
under the MIT License. The bundled files live in `dashboard/talk_vendor/` and
keep their upstream copyright headers.

A fresh install does not require `hermes-talk`. The plugin can use compatible
modules from it when installed, but keeps the bundled auth module pinned.

```text
MIT License

Copyright (c) 2026 SmokeDev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Preview input

`dashboard/live/preview-stimulus.mp3` is a synthetic reading of the plugin's
fixed test sentence, made offline using Flite's `slt` voice through FFmpeg.
It is transmitted as input to GPT-Live and is not played to the user. No Flite
or FFmpeg code is bundled.
