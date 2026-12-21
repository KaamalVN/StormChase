# Storm Chase WebGPU

Run `npm ci` and `npm run dev` at the project root, then open `/` in a WebGPU browser. The production build includes both pages.

WASD drives, Space brakes, V changes view, mouse looks around, R recovers the Jeep, T advances the clock, and F operates the anchors. Use ?webgl for the legacy game.

The environment modules in `engine/` come from [Golden Line](https://github.com/StarKnightt/golden-line/tree/3b3b3eac3ef8036447c2bc3bcf071b3423df632e/src) by Prasenjit (StarKnightt). See [MIT license](engine/LICENSE). This integration removes train lighting dependencies, widens the farm lane and moves trees to its edges. The Jeep uses the shared Storm Chase model and gauges.

The main game uses game.js, region.js and skyStorm.js. The original prototype driver and railway structures are excluded from the production build. Run node gpu-test.mjs to exercise a full intercept in Chrome.
