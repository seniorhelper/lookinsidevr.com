// Where the animals go. World metres (1 m = 1 real cm). KEEPOUT is for the scenery: no tall plants inside these discs.
import { ANCHORS, ANT_TRAIL, STEM, BIGLEAF, WEB, DAISY, BFLOWER } from '../anchors.js';
export { ANCHORS, ANT_TRAIL, STEM, BIGLEAF, WEB, DAISY, BFLOWER };
export const BEETLE = [[3.4, 2.6], [6, 1.6], [9.2, 1.4], [12, 2.8], [12.2, 6], [8, 8], [3.6, 6.6]];   // closed walk on the soil
export const TOAD = { x: 63.2, z: 21.8, yaw: .82 };                                                            // heading: +x turned toward -z by yaw
export const WORM = [[68.9, 9.0], [70.9, 10.3], [72.0, 12.6], [74.2, 14.0], [75.2, 16.4]];                         // from burrow to burrow
export const LICE = [[69.3, 14.0], [67.6, 16.4], [71.9, 16.1], [66.9, 13.9], [69.9, 17.6]];                         // where each woodlouse potters
export const KEEPOUT = [
  { what: 'ground beetle walk', x: 7.8, z: 4.6, r: 5.6 }, { what: 'hoverfly', x: 22.8, z: -10.4, r: 2 }, { what: 'woodlice', x: 69.4, z: 15, r: 3 },
  { what: 'earthworm', x: 72, z: 12.5, r: 4.2 }, { what: 'toad (13 m wide, 5 m high)', x: 63.2, z: 21.8, r: 6.6 }, { what: 'snail and caterpillar on BIGLEAF', x: 56.8, z: 59, r: 7 },
  { what: 'bee landing path', x: 6, z: 64, r: 5 }, { what: 'butterfly wings (10 m)', x: -21, z: 33.6, r: 6 }
];
