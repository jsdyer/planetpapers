# Planet Papers

[Compare published exoplanet measurements](https://coolcode.ca/planetpapers/)

<!-- coolcode:guide -->
Play planet birthdays. Guess how many years K2-137 b finishes in 24 hours and drag the time slider to light a candle for each birthday. Try your age on six planets or choose Your age here beside any measured orbit. Compare a weekend or an Earth year, then open the orbit clock to see both worlds side by side.
In Find this planet, mark a dip in real Kepler starlight or choose Find the lowest dot. Add one orbit and check what the telescope saw. Try Kepler-6 b, Kepler-7 b or TrES-2 b. Take the same two crossings to Science Arcade to predict a third. Gaps stay visible and never count as misses.
Explore nine planets with Canadian ties. Start with the 2004 dots, predict where background stars would appear, then reveal what the team saw in 2008. See why two predictions missed, why d has no diamond and how astronomers estimated the companions’ masses. On a planet page, compare the length of its year with another planet of similar size. Search for Montréal, Mont-Mégantic, MOST or Webb in the planet finder and follow the Canadian link beside each featured measurement.
How close is TRAPPIST-1 e to Earth? Choose Mass and radius by study. The three paired estimates agree closely on radius and differ more on mass. Pick a dot or choose its number to see the source, orbit and exact measurements. Show uncertainty bars to compare the reported ranges. Open all source rows to see why some studies have no dot. Explore other planets lists the worlds with at least two pairs.
The permanent measurement records compare exoplanets with at least three dated references reporting the same parameter and at least two distinct central estimates. Browse mass, radius, orbital period or minimum mass. Each profile links directly to the individual references and opens the matching planet and parameter in the chart. Other planets are linked when their records cite the same paper. On orbit and radius comparisons, the lead identifies the archive’s default solution when both measurements are available. Move the orbit clock on Kepler-1869 b or HD 181433 c through the same span of Earth days to see how many years each planet completes. Enter any nonnegative span of Earth days to compare the orbit counts. Each bright arc traces the fractional part of a turn. Choose a planet year to compare it with Earth, then read the paper and quoted orbital-period uncertainty.
In Catch a planet, cut simulated glare to spot PDS 70 b in a real telescope image. Compare early and late crossings of Kepler-19 b to see how observers inferred another planet. You can also simulate a dip in brightness, a dark line shifting towards blue and red, or a star wobbling against distant stars. Play an orbit and follow the dot on the graph. Compare discovery counts, percentages and real examples for every method in the NASA archive.
Compare Canadian research grant ceilings by role and project type. Explore Webb Cycle 5 observing time through a proposed orbit of HD 189733 b and archived TRAPPIST-1 observations.
<!-- /coolcode:guide -->

[Browse published measurements by planet](https://coolcode.ca/planetpapers/records/).

## Planet birthdays

[Play the first trip](https://coolcode.ca/planetpapers/#orbitgame=k2&view=play) or [see the answer](https://coolcode.ca/planetpapers/#orbitgame=k2&view=answer). Start with 24 hours on K2-137 b. The NASA archive’s default solution from [Adams et al. 2021](https://ui.adsabs.harvard.edu/abs/2021PSJ.....2..152A/abstract) gives a period of 0.179719 ± 0.000028 Earth days. One day divided by that period works out to 5.56424 orbits. That’s five whole birthdays, with about 56% of another orbit complete. Both quoted error bounds also give five whole birthdays.

Use **Next planet** to change the world and time span. Use **Try your age** to set the same time span on several planets. A weekend lasts 48 hours and one Earth year here lasts 365.25 days. The calculator accepts ages from 1 to 120. It runs locally and keeps the age out of links. In age mode the clock opens a standard Earth year. **Your age here** in the main explorer opens the calculator for any planet with a measured archive default period.

The game counts full turns using the central estimate. We show the published period and uncertainty in **How we count**. For long spans a small period error can move the total across a birthday. The illustration follows the elapsed fraction of a turn, with one flame for each of the first six birthdays and a counter for the full number. Long trips replay the final five crossings. In reduced motion mode, replay is manual.

To change the six presets, edit the trip list in `web/birthday-model.mjs` and keep existing public IDs stable. Check the matching default row, period, error and reference before adding a trip. Test the choices in `tests/birthdays.test.mjs` and the linked game, calculator and clock in `tests/birthday_browser.py`. The existing archive refresh supplies the data. Invalid periods leave the other choices available.

## Compare two orbits

[Run TRAPPIST-1 b and e for one Earth year](https://coolcode.ca/planetpapers/?planet=TRAPPIST-1+e&metric=mass&against=TRAPPIST-1+b&days=365.25#orbit-clock). In the December 6, 2026 NASA snapshot, the default periods from Agol et al. (2021) are 1.510826 and 6.101013 Earth days. Dividing 365.25 days by each gives approximately 241.8 and 59.87 orbits. The dials illustrate orbital phase from a common start. They do not show the planets’ current positions.

Choose a planet by name, host, or a system button. **Surprise me** samples another search result when available. With only one match it reopens the current catalogue or Canadian selection. **Compare with…** changes the left dial. **Planet year** uses the right planet’s period. A missing or one-sided period cannot replace the reference. **Copy link** pauses the clock and includes the public selections and elapsed Earth days in the link. Search text and held curves stay in the tab. When someone opens a shared link, its query goes to the site.

If the archive default contains both mass and radius, the two figures under the period open that exact solution in the paired chart. The single-measurement chart can hide unreported values or sort by newest first. Its CSV retains every original solution for the selected planet and field, including empty values, signed uncertainty columns, limit flags, dates and source URLs. The [directory](https://coolcode.ca/planetpapers/records/) searches all qualifying profiles and can link directly to a measurement. The homepage covers the wider catalogue.

The decorative banner depicts an imaginary planet. DM Sans and Plus Jakarta Sans are bundled with their licences in `web/fonts/`.

## Find this planet

**Magnify dip** focuses both charts on corresponding 0.32-day intervals. **Overlay the first dip one orbit later** shifts the first window’s timestamps by the cited period for a visual comparison. **Download this pair** exports both complete windows at their original Kepler times.

[Mark a real transit](https://coolcode.ca/planetpapers/find-transit/?planet=Kepler-6+b&pair=1). The default example starts at the first available pair for Kepler-6 b. Mark the lowest retained sample on day 134.413461, add 3.2346996 days, and compare day 137.648161 with the next measured minimum on day 137.662525. The 21-minute difference is smaller than the roughly 29.4-minute integrations. The darkest dot is only a proxy for mid-transit. Each mark uses the actual sample time, even when the page rounds its display.

We regenerated 4,244 readings from the three original [Kepler Quarter 1](https://archive.stsci.edu/missions-and-data/kepler) long-cadence FITS files at MAST for 13 May through 15 June 2009 and compared the arrays with [Science Arcade](https://github.com/jsdyer/sciencearcade/tree/25bcb4b72d50564f815a717c59d8ba671b9b5b96). Each input has 1,639 rows. We excluded 673 rows with nonzero SAP_QUALITY, then checked finite TIME and finite positive PDCSAP_FLUX. No more rows failed. The time coordinate is BKJD (BJD in TDB minus 2,454,833). We keep six decimal places of day and five decimal places of brightness as a percentage of the retained median.

| Planet | KIC | Kept | Excluded | Pairs | Period in days and cited source |
| --- | ---: | ---: | ---: | ---: | --- |
| Kepler-6 b | 10874614 | 1,405 | 234 | 7 | [3.2346996 · Esteves et al. (2015)](https://ui.adsabs.harvard.edu/abs/2015ApJ...804..150E/abstract) |
| Kepler-7 b | 5780885 | 1,429 | 210 | 4 | [4.8854892 · Esteves et al. (2015)](https://ui.adsabs.harvard.edu/abs/2015ApJ...804..150E/abstract) |
| TrES-2 b | 11446443 | 1,410 | 229 | 12 | [2.47063 · Stassun et al. (2017)](https://ui.adsabs.harvard.edu/abs/2017AJ....153..136S/abstract) |

Each build checks these fixed periods against the corresponding cited solutions in the NASA Exoplanet Archive snapshot. They match the Science Arcade selection from December 13, 2026. The three stars were chosen for repeated deep crossings. Our simple rule groups at least two points at least 0.28 percentage points below the median, at most 0.041 days apart. A pair needs a third crossing, with both intervals within 0.09 days of one published orbit. This selects easy examples and cannot independently validate that orbit. The graph breaks lines at gaps over 0.031 days. We never interpolate a missing reading. For a prediction more than 0.01025 days from the nearest sample we show the gap and withhold a verdict.

Nothing is saved. The selection link uses the public planet name and pair number. The Science Arcade link opens the same two observed dips with the third hidden, passing only the KIC and first dip number in the URL fragment. Test the destination against [pair 1](https://coolcode.ca/sciencearcade/kepler/#predict=10874614-1) whenever the shared thresholds or pairing rules change.

The build needs no network or account. To reproduce the fixed data, use `python3 scripts/kepler.py /path/to/fits --urls` to list the three public downloads. Save the files with the printed names and run `python3 scripts/kepler.py /path/to/fits`. Both the original digests and the resulting dataset digest must match before replacement. A mismatch needs manual investigation. Keep the original checksums, quality counts, cited periods and pair tests together when updating the selection.

## Canadian discoveries

[Explore six systems](https://coolcode.ca/planetpapers/canadian-discoveries/) or [filter the finder to the nine featured planets](https://coolcode.ca/planetpapers/?canada=1#canada-filter). These editorial selections distinguish the discovery team, place of observation, early evidence and later work with Canadian instruments. The sample cannot measure a national share. Some planets have only two sources or no default orbital period. The finder still opens their individual solutions.

The chart plots positions and the host's motion from Table 1 of [Marois et al. (2008)](https://arxiv.org/abs/0811.2606). It uses the two July dates to reduce the change in viewing angle from Earth's orbit. The positions are fixed historical data. The simple stationary background comparison subtracts the star's angular motion across that interval. Only b and c have both positions. The chart computes each miss as the angular distance from prediction to observation. The paper used a separate two-month baseline for d and cooling models for masses. Its assumptions, measurements and uncertainties are visible without JavaScript. The paper's 2010 follow-up appears separately.

For another example, review a primary paper or institutional account. Add the archive name, search aliases, role, reference and metric in `scripts/canada.py`. Update the stated example counts, guide and tests together. Each offline build checks the names against the NASA snapshot, lists them in the finder, adds links from eligible profiles and publishes the guide in the sitemap. The normal Pages publication steps below apply. There is no extra collector.

## Webb observing time

[Explore Cycle 5](https://coolcode.ca/planetpapers/webb-observing-time/). This fixed historical example is separate from the monthly planetary measurements. For each new cycle manually compare the linked CSA funding call (sections 3 and 6), STScI selection totals and individual programs. Keep the cycle, source links, role limits, static table, bar scale, examples, linked profile names and browser tests together. The tool uses assigned categories because the two sources describe the exact hour boundaries differently. Grants illustrate ceilings only. The 100 tiles round approved primary hours to the nearest percent. Comparison URLs contain the example, category and role.

## Coverage and sources

The NASA Exoplanet Archive's [Planetary Systems table (PS)](https://exoplanetarchive.ipac.caltech.edu/docs/API_TD_columns.html) retains separate literature solutions for each planet. This tool downloads the public [TAP table](https://exoplanetarchive.ipac.caltech.edu/TAP/sync?query=select+count%28%2A%29+as+n+from+ps&format=json) and indexes planets with two or more distinct reference URLs. Every included solution remains accessible. Some sources are archive catalogues or follow-up records. Links follow the Archive’s original references.

### Mass and radius by study

[Compare TRAPPIST-1 e](https://coolcode.ca/planetpapers/?planet=TRAPPIST-1+e&metric=mass-radius#measurements) or [try 55 Cnc e](https://coolcode.ca/planetpapers/?planet=55+Cnc+e&metric=mass-radius#measurements). The graph pairs the [PS fields](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) `pl_masse` and `pl_rade` only within one source row. Both must have positive values and a zero limit flag. The orbit comes from the same row. The separate minimum mass field never replaces a mass. Permanent profiles with at least two eligible rows link to the chart.

The summary compares central estimates in Earth units, rounded to four significant digits. A spread across papers does not measure statistical confidence or physical change. Selecting uncertainty bars rescales both axes to show the reported lower and upper errors. Different papers can share observations and use different confidence conventions. Some dots can coincide. The menu and full table retain each row separately. Follow the source link for the authors’ interpretation.

A link to one point includes the planet, the retrieval date and its row index for that snapshot. Older links show a message and the new comparison after a refresh. The chart reads the same local snapshot files as the individual measurement views. It adds no external service or collection step. The ordinary build, test and publication steps below apply.

### Two published observations

[Direct imaging](https://coolcode.ca/planetpapers/?method=imaging#play) uses the [SPHERE image of PDS 70 b](https://www.eso.org/public/images/eso1821a/), credit ESO/A. Müller et al., [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [published JPEG](https://cdn.eso.org/images/screen/eso1821a.jpg) is unchanged. The page adds an illustrative glare overlay and optional position marker. The slider has no calibration. To replace the example, check the image licence, attribution, marker coordinates, description and archive link together.

[Transit timing](https://coolcode.ca/planetpapers/?method=timing#play) plots the 66 rows of Table 2 in [Ballard et al. (2011)](https://arxiv.org/abs/1109.1561). The dots use the published observed-minus-calculated column and asymmetric one-sigma errors in minutes. The horizontal axis uses predicted midpoints relative to the first prediction so gaps retain their duration. The paper’s transit numbers are labels. For another example, transcribe the columns in `web/kepler-timing.mjs`, retain their units and update the presets, axis limits, source links, narrative and tests. Both examples stay fixed as the monthly archive shares refresh. The browser handles the controls locally.

### Which method found each planet?

The discovery shares use **all confirmed planets** in the same PS download, including those with only one paper. Each planet contributes once, under the [archive discovery method](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html) (`discoverymethod`) of its unique `default_flag=1` row. Each share divides that method’s count by the total across all methods. Displayed percentages can differ slightly from 100% after rounding. Other observations can confirm the discovery or refine an orbit without changing the discovery credit. For instance, astrometry can measure a planet’s mass even when a different method received discovery credit. The shares describe this catalogue and reflect which planets are easier to find and which surveys have run.

The monthly refresh writes [the counts and examples](https://coolcode.ca/planetpapers/data/discoveries.json) before the offline site build. The file includes the retrieval date and a link to the live grouped counts, which can change between snapshots. The collector rejects missing or duplicate default rows and blank methods. The existing workflow retains the previous published snapshot if validation fails. New methods enter the breakdown automatically. To highlight a particular planet, edit `PREFERRED` in `scripts/discoveries.py` and refresh. Each group draws up to two examples from its current members. Earliest dated discoveries fill any remaining places. The year comes from `disc_year`. An undated planet still counts.

### Comparing measurements

The finder accepts compact Kepler designations such as `kepler 1869b`, `kepler-1869b` and the archive name `Kepler-1869 b`. The archive name is used in shared links. A newly selected planet opens on a reported parameter when the previous parameter is absent. Explicit metric links still open the requested comparison. Same-system links use matching host names in the archive and point to planets with their own permanent comparison.

Choose planet mass, radius, orbital period, or minimum mass. Minimum mass uses the separate M sin i column. A paper’s failure to report a field appears as a missing value. Upper and lower limits keep their direction, and a missing error bar remains unknown. A reference can supply multiple solutions. The table combines identical values and error bounds from that same reference, and shows how many source rows they represent. Different values from the same source remain visible. Published values can depend on different models, observations or assumptions.

The precision list uses the earliest and latest distinct publication dates with positive values and a reported two-sided, nonzero uncertainty for the same field. Relative half-width is (upper error + absolute lower error) / (2 × value). The factor divides the earlier relative half-width by the later one. Tied endpoint dates with conflicting estimates are excluded. The list shows the 20 largest decreases per parameter. A narrower reported uncertainty does not establish greater accuracy. Papers can use different confidence conventions.

This research uses the NASA Exoplanet Archive, operated by the California Institute of Technology under contract with NASA under the Exoplanet Exploration Program. Cite [the Archive](https://doi.org/10.26133/NEA12) and the linked source papers. Search, selection and plotting run on the device. Source links open the cited provider.

The homepage opens with an orbit clock for TRAPPIST-1 e. Play it, scrub the elapsed days or choose a planet year. Typing a span longer than both periods extends the slider. Reset returns to zero and restores the usual range. Search by planet or host star, or try Kepler-1869 b and HD 181433 c to see how a shorter or longer year changes the dial. The selector updates both the clock and the chart of published measurements. A planet without a usable default period keeps its available paper measurements.

The orbit clock uses a positive orbital-period estimate without a limit flag from the archive’s unique default solution when available. Earth and the planet have separate dials labelled with their own hosts from the archive’s default PS rows (hostname and cb_flag). Circumbinary planets have a paired centre. Each marker tracks elapsed days divided by its own period. The rings compare elapsed time with an illustrative starting point and radius. The Earth reference uses 365.25 days. A planet year applies the original period at its full stored precision. The starting comparison is available without JavaScript.

## Catch a planet

Choose **Hold curve** to keep a dashed copy of the current transit. Change the star size, planet or path to compare two model dips at a common brightness scale. **Clear curve** removes the comparison. The observation exercises also support keyboard controls for locating PDS 70 b and stepping through the available Kepler-19 b crossings.

Open [the transit simulator](https://coolcode.ca/planetpapers/#play) or follow a link from a planet’s size comparison. The compact homepage version uses [embed mode](https://coolcode.ca/planetpapers/?embed=1#play). Add a planet to the URL with a query such as [TRAPPIST-1 e](https://coolcode.ca/planetpapers/?transit=TRAPPIST-1+e#play). The picker updates this parameter. Position, path and comparison-star size stay in the page.

Each offline build creates `data/transits.json` from the same NASA snapshot and stable profile slugs as the comparison pages. Eligible profiles have positive radius and period estimates, both without limit flags in a unique archive default solution. The simulator uses the central planet radius and links to its reference and profile. The short list in `web/transit.mjs` provides examples. Other eligible sizes follow alphabetically. No extra download schedule or service is needed.

The comparison star is hypothetical. Its radius starts at 60 Earth radii for the opening example. The minimum adjusts with planet size so that both discs fit. The stellar image is an illustration generated in the browser. The calculation treats the star as uniformly bright and the planet as opaque. At each position the fraction of light lost is the overlapping area of the discs divided by the star’s area. The plot expands the vertical scale for each size ratio, keeping it fixed when only the path changes. Playback crosses the view at constant projected speed in 10.5 seconds, independent of any real orbit or event date. See [NASA’s transit explanation](https://science.nasa.gov/exoplanets/whats-a-transit/).

### Two ways to see the star wobble

Open [radial velocity](https://coolcode.ca/planetpapers/?method=velocity#play) or [astrometry](https://coolcode.ca/planetpapers/?method=astrometry#play). Start with the telescope view. Choose Halfway and Return to compare three moments. In radial velocity, the black line moves either side of a fixed reference wavelength. In astrometry, the dashed ring marks the gold star’s first position. Each turquoise dot marks the same star at an earlier time. The overhead diagram illustrates one possible cause of a repeating signal. Real searches need repeated measurements and checks for alternative explanations. Play the orbit or drag across the graph. The two modes keep the same planet, angle and orbital phase. Compare edge-on and face-on views. In astrometry, move the system twice as far away and watch its angular size halve. The method and selected planet can be shared in the URL. Angle, distance and playback stay in the page.

Each method shows its share of confirmed planets and examples from the separate discovery summary. Expand the comparison to see every method. The real discoveries are independent of the system used in the experiment.

The spectrograph view reports wavelength and frequency changes for the same 550 nm absorption line. To first order the frequency change in hertz equals minus the radial velocity in metres per second divided by the rest wavelength in metres. The coloured arrow and the curve show the direction of the Doppler shift. The line displacement is greatly exaggerated so the shift is visible. See [ESO’s HARPS spectrograph](https://www.eso.org/sci/facilities/lasilla/instruments/harps.html).

In the camera view the dashed turquoise path previews the full wobble. The camera view measures the angular gap from the starting position in both sky directions. Its gold segment differs from the graph, which follows only the east offset from the orbit centre. For scale, the equivalent width is the tangent of that angle times the [mean lunar distance](https://science.nasa.gov/moon/by-the-numbers/), 384,400 km. [ESA’s Gaia observing techniques](https://www.esa.int/media/gaia-s-observing-techniques) illustrate a real measurement. The simulation does not model any instrument’s sensitivity.

The existing offline build also writes `data/wobbles.json`. It uses only profiles with a positive measured planet mass (pl_masse) and period in the same unique archive default solution. It excludes limits and never substitutes minimum mass. Eligible profiles link to both experiments. The examples in `web/wobble.mjs` also include rounded Earth-like and Jupiter-like comparisons. No additional source or refresh is needed.

The simulated system assumes a circular two-body orbit and a star of one solar mass. It illustrates detection methods without assigning a discovery method to the selected record. The model uses nominal solar and terrestrial mass parameters in SI units. Kepler’s third law gives the relative semimajor axis. Multiplying by the planet’s mass fraction gives the stellar orbit radius. The radial speed amplitude is the stellar orbital speed times the sine of inclination. Wavelength shifts use the first-order Doppler approximation. Astrometry projects the circular path onto the sky, with the minor axis shortened by the cosine of inclination. Dividing the stellar orbit radius in AU by distance in parsecs gives its angular semimajor axis in arcseconds.

The illustrations enlarge motion and ignore noise, sky drift, parallax, system velocity and other bodies. Spectrum lines and reference stars are schematic. The numerical signals use the selected inputs. See NASA on [radial velocity](https://science.nasa.gov/resource/exoplanet-detection-radial-velocity-method/) and [astrometry](https://science.nasa.gov/resource/astrometry/).

## Build and refresh

The source collector uses only the Python standard library. For tests and publication, install the build-time PNG renderer with `python3 -m pip install -r scripts/requirements-build.txt`. The browser app uses static files. `python3 scripts/refresh.py` retrieves the full PS row count and the measurement columns, verifies completeness and prepares a compressed source snapshot. The refresh is scheduled for 08:37 UTC on the fifth day of each month and also supports manual runs. Each successful build regenerates the permanent profiles, paginated directories and sitemap from the same snapshot. The offline build `python3 scripts/build.py` expands the checked-in snapshot into static, on-demand planet groups. Retrieval dates record a successful source fetch. Publication dates come from the individual PS solution. Failed scheduled fetches leave the previous deployment available.

Every profile with a positive measured radius and period in one unique default solution compares Earth and the planet at the same linear scale. The discs use the unrounded central radius. Colours are illustrative. Open the source details for the reported values, errors and links to compare individual measurements.

To add a printable size comparison, enter a planet’s exact archive name in `web/preview-planets.json`. For a profile with measured radius and period in a single default solution, the build draws both discs in proportion to the original radius value and publishes the same PNG in the page and sharing metadata. The permanent records also include a citation with the original reference, archive snapshot date and public record link. The citation is readable without JavaScript.

Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v`, and `python3 scripts/build.py`. Run `python3 tests/browser_smoke.py` with Playwright Chromium installed, or set `CHROMIUM_PATH` to a compatible Chromium binary.

<!-- schedule-reliability -->
## Schedule reliability

GitHub Actions schedules refreshes through [refresh.yml](.github/workflows/refresh.yml). GitHub can disable public schedules after 60 days of inactivity. The weekly [schedule guard](.github/workflows/schedule-guard.yml) asks GitHub to keep the listed workflows and the guard itself enabled. It can restore workflows disabled for inactivity, respects manual disables and never collects data.

The [CoolCode VPS watchdog](https://github.com/jsdyer/jsdyer.github.io/tree/main/services/refresh-watchdog) checks the central registry every five minutes. With GitHub App access, it can request an overdue run through GitHub Actions after a grace period. A dispatch alone does not confirm publication. Compare the [run history](https://github.com/jsdyer/planetpapers/actions) with the [published freshness data](https://coolcode.ca/planetpapers/data/index.json).
<!-- /schedule-reliability -->

Planet profiles link directly to the individual measurement tables. Each row marks its central estimate on the range for that measurement. A diamond marks the archive default when shown. Limits and quoted uncertainties remain in the text and do not set the scale.

### Reading the planet profiles

The index title shows the first and last planet on each page. At the end of a measurement table, use the index link to return to the highlighted planet in the correct part of that list. Where a size comparison is unavailable, the first table can link to a second planet with a neighbouring archive default estimate for the same measurement. This comparison excludes limits, nonpositive values and ambiguous defaults. Minimum mass and mass remain separate.

The size comparison sorts eligible profiles by unrounded default radius and then by name. Each profile links to the nearer adjacent radius, with the preceding entry first in a tie. Similar published sizes can mask different compositions and uncertainties. For measured masses of at least one Jupiter, the introduction divides the default mass by NASA’s 317.8 Earth masses per Jupiter. The table keeps original units. The Kepler-14 b example illustrates dilution with hypothetical equal brightness. Check the linked discovery paper when revising it.
