# The glass filters

**What can a reader tell us about a piece of glass?** At a particular wavelength, transmittance is the fraction of light that reaches the detector through the filter compared with the reference. The archive reports that fraction as a percentage. A result of 18.40% means 18.40 out of every 100 units of reference light reached the detector. It says nothing about a medicine or a biological sample.

## Trace one result

In [the original tables](NIST-SP260-116-Tables10abc.pdf), open the second page and find 1992 in Table 10b. At 546.1 nm, the nominal 20% filter transmitted **18.40%**. The number engraved on a holder is an approximate label. It cannot replace a measured value at a specific wavelength.

The 10% filter gives a useful example of how to discuss change. At 635 nm, Table 10a reports 10.00% in 1974 and 10.06% in 1992. The increase was 0.06 **percentage points**. Relative to the 1974 value, that is a 0.60% increase. This was the sole comparison between those two years above 0.5% in relative magnitude. NIST discusses that observation on printed page 48. That observation applies to this particular filter set.

The historical study followed **one set** over time. Comparing two years does not establish why a value changed. Replaying a year a second time returns the same record and does not provide an independent measurement.

## Dataset

R. Mavrodineanu and colleagues reported the data in [NIST Special Publication 260-116](https://doi.org/10.6028/NIST.SP.260-116), issued in March 1994. [Tables 10a, 10b and 10c](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication260-116.pdf#page=72) on printed pages 48–50 cover SRM 930 set 100.

- [measurements.json](measurements.json) gives one matrix for each of the three filters. Row order follows `years` and column order follows `wavelengthsNm`. The identifiers `10`, `20` and `30` describe nominal percent transmittance. Use two decimal places when displaying the reported percentage.
- [measurements.csv](measurements.csv) has one observation per row, with the nominal label, year, wavelength in nanometers, percent transmittance, table number and source DOI.
- There are 285 entries in each format, covering 1974 through 1992, wavelengths 440, 465, 546.1, 590 and 635 nm, and three glass filters. There are no synthetic readings, interpolated values, raw detector signals or estimates of uncertainty in these files.
- If showing transmittance density, first divide the reported percentage by 100. The density is the negative base-10 logarithm of this fraction. Label the result as calculated. NIST distinguishes this quantity from internal absorbance on printed page 3 of the [same publication](https://nvlpubs.nist.gov/nistpubs/Legacy/SP/nistspecialpublication260-116.pdf#page=27).

The rendered page images were read visually. A separate local OCR pass on the rendered images matched all 285 values by year and column. The final relative changes recalculated from those values matched all 15 printed summaries to two decimal places. The searchable text embedded in the original scan contains several OCR errors, including the first 440 nm observation. Use the visible table cells when verifying.

## What the real hardware looked like

The [holder drawings](NIST-SP260-116-Figures17-19.pdf) and [storage photograph](NIST-SP260-116-Figure22.png) show the SRM family. The [historical instrument](NIST-SP260-116-Figure1.png) used a single beam. Its [carousel photograph](NIST-SP260-116-Figure3.png) shows seven holders. For comparison, the [modern NIST diagram](NIST-2022-transmittance.jpg) explains a different light path with a separate monitor. The [NIST feature](https://www.nist.gov/news-events/news/2022/01/measuring-light-reflection-and-transmission) explains why that distinction matters.

The virtual reader uses a contemporary benchtop instrument as an exterior reference. The [GENESYS G5 manual](https://documents.thermofisher.com/TFS-Assets/CAD/Reference-Materials/genesys-g5-user-guide.pdf#page=25) explicitly gives width, depth and height in that order. The [comparison chart](https://documents.thermofisher.com/TFS-Assets/MSD/brochures/BR52989-genesys-family-brochure.pdf#page=6) agrees. The G5 did not produce the older NIST measurements. Combining those two references in a teaching scene does not establish hardware compatibility, calibration, measurement performance or actual robot operation.

## What the visitor sees

The [closed G5 UV-Vis Pro](https://www.thermofisher.com/TFS-Assets/CAD/product-images/genesys-g5-uv-vis-pro.jpg-650.jpg) sets the 376 × 347 × 218 mm outline of the virtual instrument. The drawing of the [open compartment](https://documents.thermofisher.com/TFS-Assets/CAD/Reference-Materials/genesys-g5-user-guide.pdf#page=7) shows a different insert. The [rear photograph](https://documents.thermofisher.com/TFS-Assets/CAD/Reference-Materials/genesys-g5-user-guide.pdf#page=12), [rear illustration](https://documents.thermofisher.com/TFS-Assets/CAD/Reference-Materials/genesys-g5-user-guide.pdf#page=29) and [oblique profile](https://documents.thermofisher.com/TFS-Assets/CAD/Reference-Materials/genesys-g5-user-guide.pdf#page=8) cover multiple variants. Their seams, hinge and small fittings informed the model. The sloped portrait screen uses a 7-inch diagonal and the 800 × 1,280 aspect ratio listed in the [comparison chart](https://documents.thermofisher.com/TFS-Assets/MSD/brochures/BR52989-genesys-family-brochure.pdf#page=6).

The manufacturer’s [G5 product guide image](https://documents.thermofisher.com/TFS-Assets/MSD/Product-Guides/uv-vis-spectrophotometer-pg56403.pdf#page=3) identifies the eight-position carousel as 840-303400. The [larger accessory photograph](https://documents.thermofisher.com/TFS-Assets/MSD/brochures/genesys-uv-vis-spectrophotometer-accessories-brochure-BR52302.pdf#page=5) shows its numbered ring, shallow openings and blue grip. The on-screen replay uses the centre of that grip as a seat for an illustrative cassette. The cover movement, grip height, cassette sleeve and adjacent reference dock serve the animation. Those parts and their timing make no claim about how the physical equipment fits or moves.

The NIST holder model follows the 12.70 × 12.70 × 57.15 mm housing and rounded window in Figure 19. The [case photograph](NIST-SP260-116-Figure22.png) shows the NBS mark and the 930D suffix. It illustrates the family packaging. The original measurements retain their published identification as SRM 930, set 100. The case size, retaining hardware, shutter thickness, glass tint and cap motion are visual estimates.

The [ASUS ZenScreen Touch MB16AHT specifications](https://www.asus.com/displays-desktops/monitors/zenscreen/zenscreen-touch-mb16aht/techspec/) give a 359.9 × 226.8 × 12 mm panel and 344.16 × 193.59 mm display area. The [front](https://dlcdnwebimgs.asus.com/gain/ceb875a6-3187-4d50-a844-a3412a76b67c/), [rear](https://dlcdnwebimgs.asus.com/gain/aa32c138-5952-472a-9e86-d08a84fdaca1/) and [side](https://dlcdnwebimgs.asus.com/gain/13e63002-5e64-4264-8f90-840e22820d68/) images show the lower strip, folding support and edge details. The model uses a fixed 30° tilt. Both screens display the simulator’s own replay. All marks identify the visual references only. The decorative cables and accessories imply no connection between products or endorsement by their manufacturers.

The paper table sits on the same MAULflexx 2361037 clipboard used at the observation desk. The adjoining Parker Jotter is based on the royal blue model 1953186. See [the office sources](../office/index.json) under office-23, office-24 and office-27 for the product dimensions and limits of the pen reconstruction.

## Archive notes

The [reference index](index.json) contains individual attributions. The NIST tables and drawings are US government publication excerpts. See [NIST library guidance](https://www.nist.gov/nist-research-library/library-faqs) and [NIST notices](https://www.nist.gov/copyrights-disclaimers). Preserve credit and do not imply endorsement. The manual figures and catalogue photographs remain © Thermo Fisher Scientific. The ZenScreen images remain © ASUSTeK Computer Inc. Follow the manufacturer links for these items.

Source checksums below identify the documents whose relevant pages were inspected. The local PDF excerpts keep only selected pages. The original source documents and transcribed JSON have these SHA-256 digests.

| Record | SHA-256 |
| --- | --- |
| NIST SP 260-116 full source | `e90ba51ee3f1501a7193e5142b7a01cdf358e28c782e372025d62f534d07c990` |
| G5 Series user guide full source | `194b8cd3f89cce0f3be05b30262e9b34efc41a1e467fa29e9ba8c114b9672c1c` |
| G5 comparison brochure, June 2026, assets.thermofisher.com | `1f548c60261b5fa0545ce96c32690a10e84ef3bdd366f4cc826f760774d4f970` |
| measurements.json | `d4fb9a8a47bcbdef1af72fdf85d2a205d21eb8bcc51fcadcc2e866b522e2d769` |
