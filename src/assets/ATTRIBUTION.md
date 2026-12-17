# 3D Asset & Animation Licensing Notes

All models and animations are bundled locally inside `public/assets/` so the simulator works completely offline with zero external runtime failures.

## Human Character Models
- `public/assets/models/rpm_character.glb` — Ready Player Me sample humanoid avatar sourced from the official Three.js examples repository (`mrdoob/three.js`).
- `public/assets/models/michelle.glb` — Mixamo-rigged civilian humanoid character sourced from the official Three.js examples repository (`mrdoob/three.js`).

## Motion-Capture Animations
- `public/assets/animations/*.glb` — Ready Player Me Animation Library (`readyplayerme/animation-library`, free for personal, commercial, and open-source interactive applications).

## Procedural 3D Assets & Textures
- All 50+ Indian grocery products, packaging artwork, barcode labels, shelf price rails, signage, porcelain marble floor tiles, supermarket architecture, full-size metal shopping trolleys, and Web Audio spatial SFX are generated procedurally in-engine with zero copyrighted third-party asset pack dependencies.

## Replacing Character Models
To swap the player or NPC character model, drop any Mixamo or Ready Player Me `.glb` file into `public/assets/models/` and update the URL inside `src/game/PlayerCharacter.tsx` or `src/game/NPCManager.tsx`.
