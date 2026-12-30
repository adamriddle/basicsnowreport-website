# www.basicsnowreport.com

Served by GitHub Pages. Every push to `main`, and a timer, runs `.github/workflows/snow.yml`. The timer tries three times an hour, because GitHub skips many scheduled runs, and does nothing when the live snow is under 100 minutes old. A run collects the snow, writes the pages and puts the site live. In Settings, Pages, the source must be "GitHub Actions".

`index.html` is the source of the whole site, with the site's name near the top of its script. `node tools/build-pages.mjs` turns it into `_site`: the home page plus a page with its own address, title and snow for each ski area (`/resorts/vail/`), state (`/states/colorado/`) and ranking, and the sitemap for search engines. To look at the site, run that and serve `_site`; `index.html` on its own only shows the home page. The titles and descriptions search engines show are in `about()`. The pictures are drawn in `index.html` too: `NAMED` holds the ones that come from a ski area's name, `EVERYDAY` the ones the rest take turns through, and `PAL` the colors. The style is copied from Basic Home Services, which this project never changes.

`/widget/` lets other websites copy a snow report for one mountain. Each is a small page at `/embed/<id>/`, written by `tools/build-pages.mjs`. The pictures that show when someone sends a link are in `share/`. The ones kept there hold no snow numbers, so they only need drawing again (see `tools/share-pictures.mjs`) after a new ski area or a change to the drawings. The rankings, and states with at least six inches on the way, get one with today's numbers instead: `tools/live-pictures.mjs` draws those on every run.

- `resorts.json`: 483 ski areas, every one we could find with working lifts and two marked closed, by vertical drop times skiable acres. `tools/build_resorts.py` makes it, from `tools/resort-sources.json` (the 202 biggest) and `tools/more-areas.json` (the rest). An `access` there marks one the public can't ski. `CLOSED` in the script marks one whose lifts are shut for the winter, such as Maverick Mountain and Eagle Point: the label shows beside its name, and `/near-me/` and the daily post leave it out. Take it out of `CLOSED` once the lifts run again. To add or drop a small ski area, edit `tools/more-areas.json`, and give a new one its place on the map in `tools/map-positions.json`. `tools/websites.json` holds each area's own website, which its name links to on its page; an area that isn't in it gets a plain name.
- `map.json`: the US outline.
- `cities.json`: the towns "Best snow near me" can start from. `tools/build-cities.mjs` makes it from GeoNames, CC BY 4.0.
- `snow.json`: the snow. `node tools/update-snow.mjs` makes it. It isn't kept in the repository.
- `favicon.svg`: the icon in the browser tab, in a lighter blue on dark screens. `favicon.ico` is the same picture for browsers that can't use it, so change both.
- `CNAME` holds the web address. Don't delete it.
- `indexnow.txt` is the key that lets the workflow tell Bing and other search engines, through IndexNow, that pages changed. It is meant to be public.
- `googlea51bb0e2e1fb970e.html` proves to Google Search Console that the site is Adam's. Don't delete it either.

Visits are counted with Google Analytics, in the "Basic Snow Report" property of Adam's account. `tools/build-pages.mjs` puts the counter on every page, and it only runs on www.basicsnowreport.com. `/privacy/` says what is counted, so keep the two in step.

`tools/daily-post.mjs` puts one picture a day with fresh numbers on the site's Facebook Page and Instagram, on the first run after 8 AM Pacific, unless either already has a post that day. Sunday to Saturday it takes turns between the week ahead, fresh snow, the next 24 hours and the season, and picks another when there is too little snow for one. It needs the repository secret `META_TOKEN`, a key from Meta with access to both, and only runs while the repository variable `DAILY_POSTS` is `on`. To test the key without posting, run the workflow by hand with `check`; `test` puts up the week ahead for real, even when there is already a post that day. Posts lined up in Meta's own scheduler aren't all visible to it, so use one or the other for a day. On Instagram it tags the ski areas in the picture that are in `tools/instagram.json`, which holds account names taken from the resorts' own websites.

The form on `/contact/` goes to Adam's inbox through Web3Forms, free up to 250 messages a month. `MAIL` in `index.html` is its access key: it is meant to be public, and the email address behind it is only in Web3Forms.

Snow alerts by email: the box on each ski area's page signs people up through a form at Brevo, whose address is `ALERTS` in `index.html`. Brevo keeps the addresses, in its list "Snow alerts", and emails a link to confirm; its template "Confirm snow alerts" is a copy of `confirm()` in `tools/alerts.mjs`. Every update runs `tools/alerts.mjs`, which emails people when 6 inches or more are forecast within 3 days at one of their mountains, from 6 AM to 8 PM there and once a day at most. It needs the repository secret `BREVO_KEY`, which expires on December 30, 2027. This repository and its logs are public, so never print or save an address in either. An empty `ALERTS` takes the box off the site, and removing the secret stops the emails.

Where the snow comes from:

- New snow and season totals: the resorts' own reports through SnoCountry, once a paid key is saved as the repository secret `SNOCOUNTRY_KEY`. Without it, NOAA's snowfall maps, and a weather model for Alaska.
- Season totals are NOAA's, corrected outside the Midwest with each area's average winter and the government's mountain snow stations (SNOTEL, public domain, West only). `tools/stations.mjs` does it and `tools/season-mix.json` holds what it needs; `node tools/season-mix.mjs` rebuilds that file once a winter is over, or after ski areas are added. `tools/stations.json` keeps the last station figures in case the service is down.
- `tools/reported.json` holds season totals typed in by hand. Each is dropped after two weeks.
- Forecast: the National Weather Service, then Open-Meteo where that has none.
- Temperature, wind, rain and "snowing now": Open-Meteo (CC BY 4.0). Its free service is for non-commercial sites only: ads or subscriptions need a paid plan.
- Temperature, wind and snowing now are refreshed in the visitor's browser every 10 minutes, straight from Open-Meteo. The free limit is 10,000 calls a day for each address and each ski area counts as one, so the page asks only about the ones on screen, and about every one where snow is likely (`soon` in `snow.json`) while the map or its count is on screen. The workflow waits about two hours before reading all 483 again for the same reason. That wait is the timer of the environment `next-update` in the repository settings: each update starts `next.yml`, which starts the next update when the timer runs out.

Names, places and elevations of the smaller ski areas, and most of the websites, come from OpenSkiMap and OpenSkiStats, which are built from OpenStreetMap: © OpenStreetMap contributors, under the Open Database License (ODbL) 1.0. `tools/more-areas.json` and `tools/websites.json` are available under that same license.

Host Grotesk and Inter Tight are used under the SIL Open Font License (`fonts/OFL.txt`, `fonts/OFL-inter-tight.txt`).
