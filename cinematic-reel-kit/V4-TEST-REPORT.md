# V4 release verification
- Core3D, props, immersive world module, film engine and camera JavaScript syntax checked using Node.
- Python director/preview scripts compile.
- CPU Three.js geometry regression: all ten immersive variants constructed/drawn at three sample times, finite vertex/camera coordinates, deterministic repeat seeking, ten camera presets applied and restored. All 75 legacy IDs remain registered; their full rendering was not retested.
- Python autonomous director compiled all 10 enhanced IDs, kept every one of the 30 synthetic timed words in order and the uncut input frame list, and passed audit.
- Model inspection snapshots rendered using Blender from the actual Three.js triangle geometry, object transforms and cameras, with approximate material/light translation. These are not final WebGL frames or a rendered reel.
- Chromium/WebGL test attempted, blocked because the installed Chromium launcher points to a missing browser binary. No final WebGL render, speech model, real talking-head reel or MP4 was tested in this environment. The supplied runtime instructions explain how to run that test in a working environment.
- V4 remains a stylized procedural scene library, not photogrammetry. Ten upgraded worlds plus 65 untouched stock model definitions (shared V4 material quality enhancement applies to organic surfaces); V3 old implementations remain accessible.
