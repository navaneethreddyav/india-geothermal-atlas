# India’s Geothermal Hub

Search 379 workbook records for thermal springs, wells, mineral springs and mud volcanoes. Results can be filtered by region and site type or opened from the map. Each record opens a profile with atlas citations and a coordinate-based Google Maps link. Profiles include field measurements and linked research, policy or local sources where available.

The site is served from the root of the `main` branch using GitHub Pages. It is plain HTML, CSS and JavaScript. To preview it locally, run `python3 -m http.server 8000` in the repository and open `http://localhost:8000`.

## Updating the directory

`sites.json` contains the directory and its regional notes. Preserve each record’s unique ID so existing detail links keep working. Store latitude and longitude as decimal strings in the order shown on the site. The `row` field identifies the source workbook row. Keep historical measurements and their PDF page references with any added notes. Each item in a profile’s `online` list points to a link in `webSources`. A profile’s `coverage` note describes what the available atlas evidence supports.

The supplied 2026 workbook provides the pins and location names. The Geological Survey of India’s *Geothermal Atlas of India* (2022, Special Publication 125) supplies the locality index, reported temperature readings and the underlying geology. The page numbers in the site refer to the PDF starting with the cover as page 1. Confirmed differences between the workbook and atlas are noted on individual records. The workbook and the PDF are retained as source documents outside this repository.

The map uses [Leaflet](https://leafletjs.com/), [MapLibre](https://maplibre.org/) and [OpenFreeMap](https://openfreemap.org/) with data from [OpenStreetMap](https://www.openstreetmap.org/copyright). Basemap labels use the English name supplied by the vector tiles. Places without an English name may appear without a label. The header is an illustration of a geothermal landscape.
