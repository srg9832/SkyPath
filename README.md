# SkyPath 2.0 preview

Plan high-frequency radio paths, map coverage and compare net times. SkyPath runs VOACAP and NEC-2 locally through WebAssembly. This preview includes monthly estimates for 2027–2030. Verify operational plans on the air.

## Getting started

Open the website in a current browser. For a portable copy, download the repository ZIP, extract the whole folder and open index.html. No build or server is needed for the portable tools.

New stations and the area receiver start with a flat T2FD at 30 ft, with 90 ft wire length, 18 in spacing and a 600 Ω termination. Saved setups retain their own antennas.

1. **Point-to-point** starts with Great Falls to Missoula, Montana. Enter station coordinates, power, antennas and mode. Clear the example list and add your own channels. Valid edits recalculate automatically. The top three follow the current UTC hour, independently of the chart window.
2. **Area coverage** starts with Great Falls, Missoula and Kalispell on a 50-mile Montana grid. Only Great Falls is modeled initially. Choose Yes in the Model column to include more stations. Add station creates a row at the map center. Add on map lets you place multiple pins until you choose Done. New rows start at No. It uses selected transmitters and a hypothetical receiver at every cell. Choose a small area and coarse spacing first. Calculate once, then explore times and zoom without changing the grid. The precomputed Denver dipole US demo covers three example channels. Map KMZ contains geographic grid bounds and coverage colors. The pattern may suggest site locations.
3. **Network planner** starts with the same three Montana cities on a fresh setup and lets you move and add stations. Choose automatic control, a designated control, every direct pair or relays. Calculate the network to compare the weakest required links. The percentages describe signal availability. They cannot predict simultaneous check-ins or successful message delivery.

Local time conversions use the 15th of each forecast month. The area timeline shows approximate sunlight for the selected transmitter on that date, using the chosen clock. The transmitter menu lists only modeled stations. Multi-station comparison layers use the first modeled transmitter for daylight, identified below the timeline. Dragging previews the nearest forecast hour and releasing snaps to that hour. The four events use a level horizon and civil twilight. A dash indicates no event that day. The sunlight display runs offline and does not affect propagation calculations. See [NOAA solar equations](https://gml.noaa.gov/grad/solcalc/solareqns.PDF) and [US Naval Observatory twilight definitions](https://aa.usno.navy.mil/faq/RST_defs).

The optional online street map requires internet access. For field use select Offline & help, save the offline copy, then test a reload disconnected. Browser storage can be cleared or evicted. Keep a portable ZIP as a backup.

## Data handling

The public demo uses approximate city locations. Do not commit operational plans or private station data. Hosting providers receive normal page and asset requests. Optional online streets request tiles for the visible area from OpenStreetMap. SkyPath does not upload form entries to an application server.

Encrypted defaults are separate per planner and require a passphrase. Files opened locally and the website use separate storage. Other sites under the same browser origin can share browser storage. Never rely on a public website for restricted information. Exports are unencrypted.

## Deployment and attribution

Serve the repository root as a static site, including the web folder and .nojekyll. GitHub Pages can publish the main branch root. All app assets use relative paths. For local HTTP testing run `python -m http.server 8000` from the project folder. Offline service workers require HTTPS or localhost.

See [credits](credits.txt) and [map data](MAP-DATA.txt). [Engine source](engine-source.zip) includes build instructions, the modified NEC2C source under GPLv3, upstream VOACAPL and supporting code. Extract into a source folder next to web. Third-party components retain their licenses. No agency endorsement is implied.
