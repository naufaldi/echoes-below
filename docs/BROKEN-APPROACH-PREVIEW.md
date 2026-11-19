# Broken Approach private art preview

The Scene 1 preview uses the original gameplay camera, interactions and two shallow steps. The foreground reuses the textured pine at the existing tree positions. A separate tree belt and the three distant ridges carry the forest into the valley. The playable route uses continuous wheel ruts, soft boot treads and irregular wet surfaces, while fractured cliff modules seat the front bank. Fitted cliff modules and a shallow decorative passage frame the relay, with mounted lanterns, interior sconces and warm wet-ground highlights.

## Run the local preview

1. Use Node 24 and install the workspace dependencies with `npm ci`.
2. If you have access to the private model files, extract them to `../echoes-below-scene1-private/` relative to the repository. Check their sizes and SHA-256 digests against [the external model manifest](./broken-approach-external-models.json). This directory belongs beside the checkout.
3. Start the local API with `node --import tsx server/index.ts`. In a second terminal, run `ECHOES_SCENE_ONE_PREVIEW=1 npm run dev -- --port 5190`.
4. Open `http://127.0.0.1:5190/?scene1Tripo=1&scene1Landscape=1&scene1Kit=1` on the same machine. Start New Game and enter Broken Approach. Add `&scene1Look=polish` or `&scene1Look=checkpoint` to compare the previous private art passes from the same camera.

The private kit uses the cache and relay sconce slots for the closed chest and the two interior torch mounts. The game supplies flames, lights and interaction hit areas independently of those models.

The preview serves only the listed GLB filenames through the loopback dev server. Run the preview with or without the external files. Missing props use the local fallbacks. A regular `npm run build` uses shipped assets and the production asset verifier. Keep private asset archives outside the repository and use owner-authorized private storage for transfers. The external model manifest records preview integrity and grants no redistribution rights.
