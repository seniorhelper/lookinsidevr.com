# Asset credits: animals of the realistic reef
Every animal mesh and fish skin comes from PolyAqua by Henry Luo (https://github.com/henry-luo/polyaqua), whose NOTICE.md and data/models.json name the source and license of each model. All meshes were repacked into `assets/reef/life/life.bin` (quantized, two detail levels); skins were resized and saved as WebP in `assets/reef/life/`.

| File shipped | Title | Author | Source URL | License | What was changed |
|---|---|---|---|---|---|
| turtle2.webp, turtle2-n.webp, turtle2.bin, turtle2.json | Green sea turtle | LookInsideVR | made for this ride | own work | none. Replaces the earlier turtle by Eloi, which is no longer shown (its old mesh is still inside life.bin, unused) |
| turtle.webp, turtle-n.webp, meshes `turtle.*` | Sea Turtle | Eloi (https://sketchfab.com/Eloiart), adapted by Henry Luo | https://sketchfab.com/3d-models/sea-turtle-23dcb315dea44f5082b020b04710bd31 via https://github.com/henry-luo/polyaqua | CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/) | PolyAqua: new pose, flipper weights, simplified mesh, adapted material. Here: repacked mesh, brighter color map, new swimming motion |
| shark.webp, meshes `shark.*` | Blacktip reef shark | Henry Luo | https://github.com/henry-luo/polyaqua (aqua-sea/blacktip) | MIT | New painted skin and texture layout, new motion |
| whaleshark.webp, meshes `whaleshark.*` | Whale shark | Henry Luo | same repository (aqua-sea/whale-shark) | MIT | Head and front body reshaped, new painted skin, new motion |
| manta.webp, meshes `manta.*` | Reef manta ray | Henry Luo | same repository (aqua-sea/manta) | MIT | New painted skin, new motion |
| octopus.webp, octopus-n.webp, meshes `octopus.*` | Common octopus | Henry Luo | same repository (aqua-sea/octopus) | MIT | New painted skin and relief, color change; arms, web and suckers re-rigged at load as eight bending chains (octopus.js), new motion |
| jelly.webp, meshes `jelly.*` | Moon jellyfish | Henry Luo | same repository (aqua-sea/moon-jelly) | MIT | New painted skin, new motion |
| clown, cleaner, chromis, anthias, damsel, yellowtang, idol, butterfly, longnose, wrasse, napoleon, jack, bait, eel, ray (.webp and meshes) | Aquarium gallery fish: kakurekumanomi, honsomewake, debasuzume, akanehanagoi, rurisuzume, kiirohagi, tsunodashi, togecho, fueyakko, kyusen, napoleon, shimaaji, katakuchi, chinanago, akaei | Nachat | https://cda-social.github.io/aquarium/models-gallery.html via https://github.com/henry-luo/polyaqua (nachat-fish/) | CC0 1.0 | Resized skins, mild color grading, new motion |
| parrot.webp, parrotb.webp, meshes `parrot.*` | Aquarium gallery fish: budai | Nachat | same as above (nachat-fish/budai) | CC0 1.0 | One skin recolored blue-green, one toned down, new motion |
| bluetang, emperor (.webp and meshes) | World Fish entries shown under the gallery ids nanyouhagi and tatejima: Paracanthurus hepatus, Pomacanthus imperator | codepawl (Fish Kit method by nachat_dayo) | https://huggingface.co/datasets/codepawl/world-fish-glb via https://github.com/henry-luo/polyaqua | CC0 1.0 | Resized skins, mild color grading, new motion |
| trigger, snapper, gt, barracuda, grouper (.webp and meshes) | World Fish: Odonus niger, Lutjanus kasmira, Caranx ignobilis, Sphyraena barracuda, Epinephelus lanceolatus | codepawl (Fish Kit method by nachat_dayo) | same dataset (world-fish/) | CC0 1.0 | Resized skins, new motion |

The swimming code in `core.js` adapts ideas and some formulas from PolyAqua's motion shaders (MIT, Henry Luo).

## PolyAqua license

MIT License

Copyright (c) 2026 Henry Luo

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
