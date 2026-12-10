# Notices

## Original project

Hermes GPT Live Voices continues [Hermes Live Voice by Synero](https://github.com/Synero/hermes-live-voice).
The original project's MIT license and copyright notice are in [LICENSE](LICENSE).

## Third-party code

The plugin bundles parts of [hermes-talk](https://github.com/TheSmokeDev/hermes-talk)
by SmokeDev and contributors under the MIT License. The files in
`dashboard/talk_vendor/` retain their upstream headers. A separate hermes-talk
installation is not required. The plugin always uses its bundled `talk_auth`.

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
fixed preview sentence, made offline using Flite's `slt` voice through FFmpeg.
It is transmitted as input to GPT-Live only; the user hears the selected
GPT-Live voice, never the stimulus. No Flite or FFmpeg code is bundled.

