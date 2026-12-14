# lookinsidevr.com

Static site on GitHub Pages (branch v3-site until merged). Pages: `/`, five ride pages, `/schools/`, `/mission/`, `/coming-soon/`, `404.html`.

## Security notes
- Every page has a Content-Security-Policy meta tag (script-src 'self', no inline scripts, object-src 'none', base-uri 'self', form-action 'none'; style-src allows 'unsafe-inline' because pages use small style attributes). Menu and school-form scripts live in `/s/`. Meta CSP cannot set frame-ancestors or HTTP headers (GitHub Pages limit).
- `_config.yml` excludes tools, notes (*.md) and *.mjs from the published site. Jekyll globs in `exclude` need Jekyll 3.x on GitHub Pages; check the live site after publishing that `/tools/`, `/WORLD-API.md` and `/README.md` return 404 and `/play/` and `/js/` load.
- Not owned by the site pass: `play/index.html` has inline `<style>` and likely inline script; it has no CSP meta. Add one after the engine settles (needs style 'unsafe-inline' or hashes, and WebXR/WebGL need no extra sources).

## SEO target keywords (search volumes UNVERIFIED, no keyword tool was used)
- Home: "inside the human body VR", "virtual field trip VR", "free VR for kids", "WebXR education"
- /human-body/: inside the human body VR, red blood cell VR
- /inside-a-tree/: inside a tree VR, how trees move water
- /inside-a-volcano/: inside a volcano VR, volcano virtual field trip
- /inside-a-smartphone/: inside a smartphone VR, how a phone works
- /inside-an-ant-colony/: ant colony VR, harvester ant
- /inside-a-beehive/: inside a beehive VR, honey bee hive
- /inside-a-car-engine/: inside a car engine VR, how a car engine works
- /inside-an-atom/: inside an atom VR, quantum physics for kids
- /inside-a-hurricane/: inside a hurricane VR, eye of a hurricane
- /schools/: virtual field trip VR for schools, WebXR classroom
- /mission/, /coming-soon/: brand and long-tail pages
Next step: check volumes and ranking chance with a real tool before more content is written.

## Coming-soon teaser facts and sources (checked 2026-11-30)
Blue whale (NOAA Fisheries):
- Largest animal ever to live; biggest reach ~110 ft, over 330,000 lb. https://www.fisheries.noaa.gov/species/blue-whale
- Heart ~400 lb ("weight of a studio piano"), ~60 gallons of blood per beat. https://www.fisheries.noaa.gov/feature-story/big-hearted-blue-whale . Other sources (Guinness, Britannica) say up to ~1,500 lb, so wording stays "about 400 pounds" with NOAA named. Recheck before the ride ships.
- Baleen works like a sieve; biggest may eat up to 6 tons of krill a day. https://www.fisheries.noaa.gov/species/blue-whale
- No blowhole fact is published yet: NOAA page did not give one. Source one before using.
Dinosaurs (National Park Service, https://www.nps.gov/subjects/fossils/what-makes-a-dinosaur-a-dinosaur.htm):
- Mesozoic Era 252 to 66 million years ago; birds evolved from small meat-eating dinosaurs; dinosaurs defined by upright limbs.
Old West (Kansas Historical Society, https://www.kansashistory.gov/p/the-chisholm-trail/12670):
- Chisholm Trail over 600 miles; an estimated 5 to 6 million cattle driven north from Texas; Dodge City last and most famous cattle town. These cover the cattle-drive era (1867 on); an 1880s-town-specific source (for example NPS or a state historical society) should be added before the ride is built.

## Claims to keep true
- "No analytics/tracking": checked by searching play/ and js/ for fetch, beacon, gtag, analytics; only local asset fetches found (2026-11-30).
- "Tested on Quest 3 at 90 FPS": only the ant world is measured (FPS 89 to 91, GPU 77 to 97 percent, per WORLD-API.md). The mission page says so. Re-measure other worlds before claiming more.
- Mission mode and "see yourself" copy assumes the v3 engine ships them.
- The site images are original (SVG drawings in /img/ plus in-headset screenshots).
