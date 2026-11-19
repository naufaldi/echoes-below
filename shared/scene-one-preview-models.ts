// Filenames permitted by the local Scene 1 viewer. Source assets live outside the repo.
export const sceneOneModels = [
  'cart', 'wheel', 'stone-arch', 'stone-stairs-two-treads', 'broken-wall', 'ruined-column', 'wall-lantern',
  'tarp-shelter', 'bedroll', 'campfire-base', 'woven-ground-mat', 'crate', 'barrel',
  'signpost', 'broken-plank', 'grass-tuft', 'rust-shrub', 'pine', 'boulder', 'hanging-ivy', 'stone-rubble', 'cliff-module',
  'forgotten-chest', 'relay-sconce',
] as const;
export type SceneOneModel = typeof sceneOneModels[number];
