# www.basicsnowreport.com

Served by GitHub Pages. Every push to `main`, and a timer every hour, runs `.github/workflows/snow.yml`: it collects the snow and puts the site live. In Settings, Pages, the source must be "GitHub Actions".

`index.html` is the whole page, with the site's name near the top of its script. The style is copied from Basic Home Services, which this project never changes.

- `resorts.json`: the 200 resorts, by vertical drop times skiable acres. `tools/build_resorts.py` makes it.
- `map.json`: the US outline.
- `snow.json`: the snow. `node tools/update-snow.mjs` makes it. It isn't kept in the repository.
- `CNAME` holds the web address. Don't delete it.
- `<meta name="robots" content="noindex">` keeps the site out of search engines. Remove it at the real launch.

Where the snow comes from:

- New snow and season totals: the resorts' own reports through SnoCountry, once a paid key is saved as the repository secret `SNOCOUNTRY_KEY`. Without it, NOAA's snowfall maps, and a weather model for Alaska.
- `tools/reported.json` holds season totals typed in by hand. Each is dropped after two weeks.
- Forecast: the National Weather Service, then Open-Meteo where that has none.
- Temperature, wind and "snowing now": Open-Meteo (CC BY 4.0). Its free service is for non-commercial sites only: ads or subscriptions need a paid plan.
- Temperature, wind, snowing now and the last hour are refreshed in the visitor's browser every 10 minutes, straight from Open-Meteo. The free limit is 10,000 calls a day for each address and one refresh is 200, so the workflow could not do this itself.

Host Grotesk and Inter Tight are used under the SIL Open Font License (`fonts/OFL.txt`, `fonts/OFL-inter-tight.txt`).
