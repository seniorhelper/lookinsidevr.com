# Body world: what it really looks like inside (build notes)

Research notes behind the v2 body upgrade. Each point says what it means for the build. Scale used in the ride: 1 m is about 7.5 µm (one red cell is about 1 m across).

## Route: hub and spoke
- Blood goes from the body through the right heart, the lungs and the left heart, then out to **one** organ bed and back through veins to the right heart. The ride's route graph (route.js) follows that.
- Liver: gut blood reaches the liver through the hepatic portal vein, then drains through the hepatic veins into the inferior vena cava. Simplified in the ride as SMA, villus capillaries, portal vein, sinusoids, hepatic vein.
- Veins join the IVC at three levels: iliac (legs and pelvis), renal, then hepatic, just below the right atrium. The SVC collects the jugular and subclavian (arm) veins.

## Ventricles
- The inner wall is covered in **trabeculae carneae**: irregular muscular ridges and bridges, lined with endocardium. They are coarser in the right ventricle than the left. Build: displaced ridge field on the heart wall, plus raised muscle columns that cross the wall.
- **Papillary muscles** are the largest trabeculae. The right ventricle has three (anterior, posterior, septal; the anterior is largest), and the left has two. **Chordae tendineae** run from their tips to the valve leaflets. They tighten in systole so the leaflets cannot swing back into the atrium. Build: thin white glossy cords fanning from the papillary tips to the leaflet edges.
- The **moderator band** (septomarginal trabecula) crosses the lower right ventricle from the septum to the base of the anterior papillary muscle. It carries part of the conduction system. Build: one thick muscle bridge across the right ventricle only.
- The left ventricle wall is much thicker than the right.
- Sources: [Kenhub, trabeculae carneae](https://www.kenhub.com/en/library/anatomy/trabeculae-carneae); [Wikipedia, trabeculae carneae](https://en.wikipedia.org/wiki/Trabeculae_carneae); [U. Minnesota Visible Heart Lab, RV papillary muscles](https://www.vhlab.umn.edu/atlas/right-ventricle/papillary-muscles/index.shtml); [Elsevier, right ventricle](https://www.elsevier.com/resources/anatomy/cardiovascular-system/heart-pericardium/right-ventricle/18325)

## Valves
- AV valves: the tricuspid has three leaflets and the mitral has two. The semilunar valves (pulmonary and aortic) each have three cusps. Leaflets are thin, fibrous and pale. Build: translucent pinkish-white leaflets that close with the beat ("lub" for the AV valves, "dub" for the semilunar valves).
- **Vein valves** are mostly bicuspid: two leaflets, each made of two endothelial layers around a thin connective-tissue core. Each leaflet sits in a dilated pocket of the vein wall (the valve sinus). They are most numerous low in the leg and become fewer toward the hip. Build: two-cusp pocket valves with a sinus bulge in the leg and arm veins. They open as you pass and drift partly shut behind you.
- Sources: [PMC3578722, venous/lymphatic valves](https://pmc.ncbi.nlm.nih.gov/articles/PMC3578722); [RJME, valvular segment of the leg veins](https://rjme.ro/archive/51/1/25/); [Springer, importance of valves](https://link.springer.com/doi/10.1007/s00018-012-1110-6)

## Arteries and veins
- Arteries have a smooth, glistening endothelium (intima), a thick muscular media and a fibrous adventitia. Build: smooth wet wall with faint longitudinal folds. The cut edge of each fork opening shows the three bands (pale intima, red-brown media, yellowish adventitia). This is artistic licence: a real bifurcation is lined continuously, so the layers are only seen in a cut section.
- Veins have thinner walls and sag into an oval cross-section, with a darker wine colour. Build: an oval ring profile and a darker, more translucent wall.

## Capillaries
- A capillary wall is one layer of flat endothelial cells, with the nucleus making a bulge. The lumen is about the width of a red cell, so cells pass in single file and fold (into "parachute" or "slipper" shapes). Build: a narrow tube with nucleus bumps, and a single-file train of cup-shaped red cells.
- Liver **sinusoids** have a highly fenestrated, sieve-like endothelium ("the liver sieve") with a patchy basal lamina, past plates of hepatocytes, and Kupffer cells (macrophages) lining them. [Elsevier, sinusoid](https://www.elsevier.com/resources/anatomy/hepatic-lobule/micro-anatomy/sinusoid/15748), [PMC3962122](https://pmc.ncbi.nlm.nih.gov/articles/PMC3962122)
- **Glomerulus**: a tuft of fenestrated capillary loops inside Bowman's capsule, wrapped by podocyte foot processes. [Springer review](https://link.springer.com/article/10.1186/2040-2384-2-14)
- **Brain**: the capillaries are continuous, non-fenestrated and sealed by tight junctions (the blood-brain barrier). Astrocyte end-feet cover almost all of the capillary surface (one EM reconstruction found about 0.3% left exposed). [PMC10872621](https://pmc.ncbi.nlm.nih.gov/articles/PMC10872621/), [Lecturio](https://www.lecturio.de/medical-courses/types-capillaries-nursing.lecture)
- **Lung**: thin translucent alveoli wrapped in a dense capillary mesh.

## Blood
- Red cells are biconcave discs (Evans-Fung profile), glossy and slightly translucent at the thin centre. White cells are larger and pale, and platelets are small and amber-white. Plasma is pale straw coloured.
- Real blood is opaque. As artistic licence, the ride uses a clear amber-red plasma haze that thickens with distance (fog), so you can see.

## Known simplifications (honest)
- One fork at the abdominal aorta stands in for three levels of branches (celiac/SMA, renal, iliac).
- The ride crosses the heart's chambers in about 100 m. Distances are set for comfort, not scale.
- The anatomy chart's route lines follow the drawn vessels by segment fraction, not true 3D projection.

## v3: what it really looks like (colour and surface)
What changed in the v3 look, and why. Reference: endoscopic video inside beating hearts ([U. Minnesota Visible Heart Lab atlas](https://www.vhlab.umn.edu/atlas/)) and the sources above.
- **Inside a ventricle** the wall is not a red tube. It is a pale pink-tan sponge of rounded muscle bundles (trabeculae carneae) with deep dark pits between them, all under a thin, wet, glistening skin (endocardium). Build: baked `heart` texture (woven bundles, fibre grain, dark pits, cavity map so pits do not shine), deeper ridges in the wall mesh, and about 40 free muscle bridges that lift off the wall.
- **Papillary muscles** are thick columns that rise from the wall and end in two or three heads. **Chordae tendineae** leave the heads as white glistening cords and split into finer strands before they reach the leaflet. Build: lumpy columns with buttress roots and heads, pale fibrous caps, cords that branch.
- **Valve leaflets** are thin, pale cream sheets of collagen. They are a little see-through in the middle and thicker and whiter along the free edge, where the chordae attach. Build: baked `leaflet` texture (alpha = thickness), a soft light on the far side of each valve so the thin part glows, a white edge band. Leaflets ease shut and open with the beat and never slam.
- **Vessel lining** is pale, pink and wet, with long spindle-shaped endothelial cells lined up along the flow. It is not bright red: the red comes from the blood. Build: baked `lining` texture, low roughness in patches only.
- **Capillary wall** is one layer of very thin cells: you can see the fine outline where two cells meet and the bulge of each nucleus, and the tissue outside glows through. Red cells go through one at a time and stretch where the vessel pinches in. Build: baked `cap` texture, a soft glow through thin parts, gentle pinches every few metres, cup-shaped cells that lengthen as they squeeze.
- **Blood flow** surges with each heartbeat in arteries and the heart, and is steady in capillaries and veins. Build: the cells' speed rises and falls on the same 0.857 s clock as the heartbeat sound, in arteries and heart chambers only.
- Honest licence: real blood is opaque, real trabeculae are far bigger than a blood cell, and the colours follow clear-fluid endoscopy, not what a red cell would "see".

## v3: mission targets and quizzes (where each fact comes from)
Every quiz asks about a fact shown at that same stop (stops.js), and every target fact is a stop fact or a line from the sections above.
| Item | Fact used | Source |
|---|---|---|
| Quiz, bone marrow / target "Bone marrow" | Red cells are made in red bone marrow | stop 1 facts (v1, checked) |
| Quiz, right heart | Chordae tendineae stop the valve flaps flipping back | "Ventricles" above (Kenhub, VH Lab) |
| Quiz, lungs / target "Lung air sac" | Oxygen in, carbon dioxide out, through very thin walls | stop 3 facts |
| Quiz, left heart / target "Mitral valve" | Mitral valve has two flaps, the others three | "Valves" above |
| Targets "Tricuspid", "Pulmonary", "Aortic" valve | Three flaps or cusps each; the aorta is the largest artery | "Valves" above; stop 4 facts |
| Quiz, brain / target "Brain neuron" | About 86 billion neurons | stop 5 facts |
| Quiz, arm | Pulse is felt at the radial artery in the wrist | stop 6 facts |
| Quiz, liver / target "Liver cells" | The liver can regenerate | stop 7 facts |
| Quiz, kidney / target "Kidney filter" | About 180 litres filtered a day; about a million nephrons per kidney | stop 8 facts |
| Quiz, capillaries / target "Fingertip capillary loop" | Single file; hairpin loops under the fingerprint ridges | stop 9 and stop 6 facts; "Capillaries" above |
| Quiz, vein valves | Pocket valves open toward the heart | "Valves" above (PMC3578722) |
| Target "White blood cell" | White cells are part of the immune system and help fight infection | [MedlinePlus, Blood](https://medlineplus.gov/blood.html); "Blood" above |

## v3 pass 2: every organ place has its own signature
Goal: no two places can be mistaken for each other. Each has its own set piece, scale, light colour and haze. Builders: `organs.js`.
| Place | What you see (signature) | Light and haze | Anatomy behind it | Source |
|---|---|---|---|---|
| Kidney | A knot of capillary loops beside you, each loop coated in cream interlocking "feet" with dark slits, podocyte cell bodies riding on the loops, all inside a big golden cup with a round drain | Bright, clear straw-gold (filtrate is clear) | The glomerulus is a tuft of fenestrated capillary loops. Podocytes wrap the loops with interdigitating foot processes; fluid leaves through the slits between the feet into Bowman's space, then drains at the urinary pole into the proximal tubule | [Springer review](https://link.springer.com/article/10.1186/2040-2384-2-14); [Wikipedia, Podocyte](https://en.wikipedia.org/wiki/Podocyte); [Wikipedia, Bowman's capsule](https://en.wikipedia.org/wiki/Bowman%27s_capsule) |
| Lungs | Bright hollow air sacs on every side, like a honeycomb of cups, each lined with a red capillary net; cells ahead of you turn from dark to bright red | The brightest place: cool, airy daylight | The capillaries run in the thin walls (septa) between alveoli, so blood is spread in a sheet between air spaces. Alveolar macrophages ("dust cells") crawl on the sac walls and engulf dust and germs | [Wikipedia, Pulmonary alveolus](https://en.wikipedia.org/wiki/Pulmonary_alveolus); [Wikipedia, Alveolar macrophage](https://en.wikipedia.org/wiki/Alveolar_macrophage) |
| Liver | The wall itself is a sieve: groups of round holes (sieve plates) and a few bigger gaps, with brown many-sided liver cells right behind; pale star-shaped Kupffer cells on the wall | Dim, dense, spice-brown | Sinusoid endothelium is fenestrated with no continuous basal lamina; the space of Disse lies between it and the hepatocyte plates; Kupffer cells are macrophages living on the sinusoid wall that remove germs and worn-out red cells | [Elsevier, sinusoid](https://www.elsevier.com/resources/anatomy/hepatic-lobule/micro-anatomy/sinusoid/15748); [PMC3962122](https://pmc.ncbi.nlm.nih.gov/articles/PMC3962122); [Wikipedia, Kupffer cell](https://en.wikipedia.org/wiki/Kupffer_cell) |
| Brain | A sealed, glassy capillary paved on the outside with teal pads (astrocyte end-feet) on stalks from star-shaped astrocytes; neurons are only soft silhouettes with slow signals in the haze | Deep indigo, cool key light: the only cold place | Brain capillaries are continuous with tight junctions; astrocyte end-feet cover almost the whole outer surface | [PMC10872621](https://pmc.ncbi.nlm.nih.gov/articles/PMC10872621/); [Wikipedia, Astrocyte](https://en.wikipedia.org/wiki/Astrocyte) |
| Leg muscle | A narrow capillary running between thick striped muscle fibres, with flat dark nuclei at the edge of each fibre | Deep crimson | Skeletal muscle fibres are long, striated and multinucleated, with nuclei at the periphery; capillaries run parallel to the fibres | [Wikipedia, Skeletal muscle](https://en.wikipedia.org/wiki/Skeletal_muscle) |

Blood details added in pass 2:
- **Glycocalyx**: the lining of every vessel carries a fuzzy sugar coat. Build: a soft pale fuzz on vessel walls where they turn edge-on to the eye. [Wikipedia, Glycocalyx](https://en.wikipedia.org/wiki/Glycocalyx)
- **A white cell leaving the blood** (leukocyte extravasation, mostly in the small veins just past the capillaries): the cell rolls along the wall, sticks, flattens and squeezes out between endothelial cells. Build: one scripted white cell in the first stretch of vein after each organ. [Wikipedia, Leukocyte extravasation](https://en.wikipedia.org/wiki/Leukocyte_extravasation)
- **Fat droplets (chylomicrons)**: fat absorbed by the gut is packed into chylomicrons that enter the lymph (the lacteal in each villus), not the portal vein. The lymph drains through the thoracic duct into the veins at the base of the neck. So the pale yellow fat specks are shown in the **superior vena cava**, not straight after the gut. [Wikipedia, Chylomicron](https://en.wikipedia.org/wiki/Chylomicron); [Wikipedia, Thoracic duct](https://en.wikipedia.org/wiki/Thoracic_duct)
- **Blood thins out inside organs**: in real exchange vessels cells pass almost in single file. The organ vessels in the ride are wider than real ones (for comfort), so about 60 % of the free red cells fade away there to keep the view of the place clear.

Heart valves (pass 2): leaflets now curve into the stream, the free edge carries a rounded white rim (the thick "rough zone" where the cords attach), the shut semilunar valves show three deep pillows, the chordae are thicker tapered cords that flare at both ends, and each papillary muscle head ends in a rounded cap.

Honest licence (pass 2): liver fenestrae are about 0.1 micrometre across in life, far too small to see at this scale; they are drawn roughly 20 times larger. The glomerular loops, alveoli and muscle fibres are sized for readability. Astrocyte end-feet are drawn with gaps so the neurons beyond can be seen (in life they cover nearly everything). The white cell's exit is paced by the rider's approach, not by real time (minutes).

New mission targets (pass 2) and their facts:
| Target | Fact used | Source |
|---|---|---|
| Podocyte (foot cell) | Podocytes wrap finger-like feet around the filter capillaries; fluid leaves through slits between the feet | Kidney row above |
| Bowman's capsule drain | Filtered fluid collects in Bowman's capsule, then drains into a tubule | Kidney row above |
| Dust cell (macrophage) | Macrophages on the air sacs swallow dust and germs | Lungs row above |
| Kupffer cell | Kupffer cells catch germs and worn-out red blood cells | Liver row above |
| Astrocyte end-foot | Astrocytes wrap their feet around brain capillaries; part of the blood-brain barrier | Brain row above |
| Muscle fibre | Muscle fibres look striped; capillaries run alongside them | Muscle row above |
| Lacteal (lymph vessel) | Fat enters the lacteal in each villus, not the blood capillaries (gut set: a pale milky vessel beside the capillary) | [Wikipedia, Lacteal](https://en.wikipedia.org/wiki/Lacteal) |
| Megakaryocyte (platelet maker) | Megakaryocytes in the marrow sit beside the sinusoids and extend beaded arms (proplatelets) into them, which break up into platelets. New red cells (reticulocytes) also leave the marrow by squeezing through the sinus wall | [Wikipedia, Megakaryocyte](https://en.wikipedia.org/wiki/Megakaryocyte); [Wikipedia, Reticulocyte](https://en.wikipedia.org/wiki/Reticulocyte) |
| White cell squeezing out | White cells can squeeze out between wall cells to reach germs in the tissue | Blood details above |
