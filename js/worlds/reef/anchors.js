// Written by tools/make-anchors.mjs from path.js. pos = where the stop's action is (metres), look = unit direction from the
// rider's eye to it, r = radius of the action area, seabedY = terrain height under pos (coral and rocks can stand above it:
// anemone disc, parrotfish bite point and octopus rock top are at pos (on a rock whose top is pos.y). cleaning pos is open water: the
// coral head under it tops out 0.95 m lower and nothing solid is within 0.9 m). eye = the rider's eye at the stop,
// fwd = the way the ride faces there (the rider sees about 45 degrees to each side), u = 0..1 along the loop.
// Keep animals at least 0.6 m from the eye path everywhere (path.js routeAt(x, z) gives the distance and eye height).
export const ANCHORS = {
  "descent":{"pos":[4.17,-3.8,-8.56],"look":[0.161,-0.165,-0.973],"r":8,"seabedY":-4.43,"eye":[3,-2.6,-1.5],"fwd":[0.37,0,-0.93],"u":0},
  "crest":{"pos":[27.38,-4.6,-5.78],"look":[0.947,-0.252,0.201],"r":4,"seabedY":-5.91,"eye":[24,-3.7,-6.5],"fwd":[1,0,0.03],"u":0.0788},
  "anemone":{"pos":[41.89,-7.11,-2.07],"look":[0.556,-0.443,0.703],"r":1,"seabedY":-8.46,"eye":[41,-6.4,-3.2],"fwd":[0.97,0,0.26],"u":0.1413},
  "cleaning":{"pos":[58.91,-8.25,3.24],"look":[0.733,-0.134,0.667],"r":2,"seabedY":-10.09,"eye":[57,-7.9,1.5],"fwd":[0.98,0,0.19],"u":0.2009},
  "parrotfish":{"pos":[72.75,-9.85,1.11],"look":[0.875,-0.375,0.306],"r":2,"seabedY":-11.14,"eye":[71,-9.1,0.5],"fwd":[0.97,0,-0.24],"u":0.2516},
  "octopus":{"pos":[86.97,-10.39,0.3],"look":[0.536,-0.438,0.721],"r":1.2,"seabedY":-11.6,"eye":[86,-9.6,-1],"fwd":[0.96,0,0.29],"u":0.3063},
  "wall":{"pos":[104.11,-16,27.53],"look":[0.343,0.142,0.929],"r":10,"seabedY":-76.9,"eye":[101.7,-17,21],"fwd":[-0.01,0,1],"u":0.4238},
  "blue":{"pos":[114.08,-17.1,43],"look":[0.496,-0.054,0.866],"r":20,"seabedY":-77.65,"eye":[109.5,-16.6,35],"fwd":[0.3,0,0.95],"u":0.4834},
  "sand":{"pos":[82.46,-13.91,57.54],"look":[-0.769,-0.459,0.444],"r":6,"seabedY":-13.91,"eye":[86,-11.8,55.5],"fwd":[-0.99,0,0.15],"u":0.6074},
  "ascent":{"pos":[36.16,-4.8,42.77],"look":[-0.66,0.046,-0.75],"r":5,"seabedY":-10.7,"eye":[39,-5,46],"fwd":[-0.89,0,-0.45],"u":0.7817},
};
// Water colour comes from water-glsl.js; fogColor (linear) and fogDensity are only a match for things that cannot use it.
export const WATER = { surfaceY: 0, fogColor: [0.016, 0.16, 0.30], fogDensity: 0.04, sunDir: [0.34, 0.9, -0.27] };
export { floorY, routeAt } from './path.js';
