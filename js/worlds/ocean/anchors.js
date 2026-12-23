// Anchor points for the ocean world (written by tools/make-anchors.mjs from path.js, then frozen). Names are fixed by the
// shared contract. pos = where that stop's action happens (world metres), r = radius of the action area, seabedY = the
// seabed height under pos (the wall and blue stops are over the deep drop-off: -90 means "far below, out of sight").
// Extra fields: eye = the rider's eye point at the stop, fwd = the direction the rider faces there, u = 0..1 along the loop.
// The sea surface is y = 0; +y is up. Moved anchors are listed in NEEDS-FROM-ENGINE.md under "moved anchors".
export const ANCHORS = {
  "descent":{"pos":[5.56,-3.8,-8.01],"r":8,"up":[0,1,0],"seabedY":-5.68,"eye":[3,-2.6,-1.5],"fwd":[0.37,0,-0.93],"u":0},
  "crest":{"pos":[27.19,-4.31,-5.79],"r":5,"up":[0,1,0],"seabedY":-5.51,"eye":[24.02,-3.7,-6.5],"fwd":[1,0,0.03],"u":0.0788},
  "anemone":{"pos":[42.87,-7.25,-2.44],"r":1.5,"up":[0,1,0],"seabedY":-8.41,"eye":[41,-6.4,-3.2],"fwd":[0.97,0,0.26],"u":0.1412},
  "cleaning":{"pos":[59.46,-8.2,2.33],"r":2.5,"up":[0,1,0],"seabedY":-11.02,"eye":[56.97,-7.9,1.49],"fwd":[0.98,0,0.19],"u":0.2008},
  "parrotfish":{"pos":[73.59,-10.1,0.88],"r":3,"up":[0,1,0],"seabedY":-11.38,"eye":[71.02,-9.1,0.5],"fwd":[0.97,0,-0.24],"u":0.2517},
  "octopus":{"pos":[88.15,-10.85,-1.3],"r":2,"up":[0,1,0],"seabedY":-11.74,"eye":[85.97,-9.6,-1.01],"fwd":[0.96,0,0.28],"u":0.3063},
  "wall":{"pos":[103.12,-17,27.02],"r":10,"up":[0,1,0],"seabedY":-75.86,"eye":[101.7,-17,21],"fwd":[-0.01,0,1],"u":0.4238},
  "blue":{"pos":[111.93,-17.6,42.6],"r":20,"up":[0,1,0],"seabedY":-82.52,"eye":[109.49,-16.6,34.98],"fwd":[0.3,0,0.95],"u":0.4833},
  "sand":{"pos":[82.43,-13.91,55.73],"r":6,"up":[0,1,0],"seabedY":-13.91,"eye":[86.03,-11.8,55.5],"fwd":[-0.99,0,0.15],"u":0.6072},
  "ascent":{"pos":[35.86,-5,44.41],"r":6,"up":[0,1,0],"seabedY":-11.74,"eye":[38.98,-5,45.99],"fwd":[-0.89,0,-0.45],"u":0.782}
};
// fogColor is linear 0..1 RGB of the mid-reef water; sunDir points from the scene toward the sun (normalized).
export const WATER = { surfaceY: 0, fogColor: [0.03, 0.27, 0.36], sunDir: [0.34, 0.9, -0.27] };
export { floorY } from './path.js';
