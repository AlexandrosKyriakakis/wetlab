# Light and mass in pure water

The two displays ask different questions. [Water and light](#water-and-light) uses published absorption measurements. [Mass of water](#mass-of-water) uses a published density equation. Both report calculated results.

## Water and light

Compare the same amount of incoming light at two wavelengths. Across 1 metre of pure water, the absorption model leaves about 99% at 450 nm (blue) and 71% at 650 nm (red). Across 10 metres the corresponding numbers are about 91% and 3%. This is one reason the blue tint is easier to notice over a long path.

### Reading the two screens

The [Hach DR6000](https://cdn.hach.com/7FYZVWYB/at/njs64wfsc4n44vjg8n2vv8/LPV4419900012_Spectro-DR6000-LZ_V2.jpg) is a spectrophotometer, an instrument for comparing light at different wavelengths. Its screen stays dark in the room. The model uses the [manufacturer’s exterior dimensions](https://cdn.hach.com/7FYZVWYB/at/g3xrjm6x53wnv8q89p5jb4qg/DOC0525225008-DR6000.pdf#page=2) of 500 mm wide, 460 mm deep and 215 mm high and the nominal 7-inch display diagonal. The [outline](https://cdn.hach.com/7FYZVWYB/at/bbv7vf8nrw3tvjkwgmmqkkb/DOC0325220118.pdf#page=3) and [second angle](https://cdn.hach.com/7FYZVWYB/at/bbv7vf8nrw3tvjkwgmmqkkb/DOC0325220118.pdf#page=1) help place the badge, panel joints and raised grip. The contour, surface finish, symbols and positions of small parts are estimates from photographs. The model has no internal optics, instrument software or device connection.

The separate [iPad A16](../office/index.json) on the [Satechi R1 stand](https://satechi.com/cdn/shop/products/r1-aluminum-hinge-holder-foldable-stand-mobile-tablet-satechi-405285.jpg?v=1569205443&width=2500) displays the Moneta calculation. Its [hinges](https://satechi.com/cdn/shop/products/r1-aluminum-hinge-holder-foldable-stand-mobile-tablet-satechi-364364.jpg?v=1569205370&width=2500) and pose are approximate. The light source, water path and detector are drawings on that screen. Changing the path changes the calculated transmission while the drawing stays the same size. Hide the beam to see the illustration without its colour, or switch the chart to compare three wavelengths.

### Measured input

Each row in [absorption.json](absorption.json) gives wavelength in nanometres and volume absorption coefficient in reciprocal metres. Values come from [NASA’s 2003 correction to Table 1.1](https://oceandata.sci.gsfc.nasa.gov/files/resources/docs/technical/volivch1err1.pdf#page=3). The correction updates the original source and restores the precision of the published results. The numbers represent processed experimental measurements from [Pope and Fry, Applied Optics, 1997](https://pubmed.ncbi.nlm.nih.gov/18264420/). For the underlying uncertainties consult Table 3 of the paper. These are historical results and have finite precision.

The λ and a_w columns appear in three blocks on corrected page 4. Each pair was checked against Table 3 from the [original article](https://doi.org/10.1364/AO.36.008710). All 61 pairs matched exactly. The wavelength grid includes 400 and 700 nm and steps by 5 nm without gaps. Its smallest sampled coefficient is 0.00444 m⁻¹ at 415 nm. The authors locate the broad minimum near 418 nm from their finer measurements.

### Calculated output

For a path of length L metres and coefficient a per metre, the fraction remaining after absorption alone is exp(−aL). Multiply by 100 for a percentage. At zero path length every wavelength gives 100%. Doubling the length squares the remaining fraction. These are useful checks when changing the controls.

| Wavelength | Measured coefficient (m⁻¹) | Calculated at 1 m | Calculated at 10 m |
| --- | ---: | ---: | ---: |
| 450 nm | 0.00922 | 99.08% | 91.19% |
| 550 nm | 0.0565 | 94.51% | 56.84% |
| 650 nm | 0.340 | 71.18% | 3.34% |

The viewer offers paths from 0.1 to 5 m. The 10 m column illustrates the equation over a longer distance. Rounding here allows software checks. It does not imply matching experimental precision. Any values between tabulated wavelengths require interpolation. The calculation excludes scattering, reflections at container walls, changes in temperature, dissolved substances and detector response. Real beam attenuation includes both absorption and scattering. See the [Ocean Optics Web Book derivation](https://www.oceanopticsbook.info/view/absorption/measurement-of-absorption). A screen colour is illustrative without a specified illuminant, observer and display model.

## Mass of water

Can two equal volumes have different masses? Compare **100 mL of air-free water at 4 °C** with **100 mL at 30 °C**. The first volume contains about 0.433 g more water. These are separate cases, each with a fixed volume at its own temperature. A single portion would keep its mass as its temperature changed, provided no water entered or left.

### From temperature to mass

The reference is [NISTIR 7383, GLP 10, April 2013](https://www.nist.gov/system/files/documents/2017/05/09/NISTIR_7383_2013-04-24_2015-01-14.pdf#page=14), printed page 4 of 5, PDF page 14. The [published page](https://www.nist.gov/system/files/documents/2017/05/09/NISTIR_7383_2013-04-24_2015-01-14.pdf#page=14) gives Equation 1 for air-free water from 0 to 40 °C. Its footnote 2 credits M. Tanaka, G. Girard, R. Davis, A. Peuto and N. Bignell, *Metrologia* 38, 301–309 (2001).

For temperature `t` in °C, the model evaluates the density `ρ` in kg/m³.

```text
ρ = 999.974950 × [1 − (t − 3.983035)² × (t + 301.797) / (522528.9 × (t + 69.34881))]
```

Mass equals density times volume. Since 100 mL equals 0.0001 m³, the mass in grams is `ρ × 0.0001 × 1000 = ρ / 10`. The table shows the numbers stored in the report alongside the rounded balance display.

| Case | Temperature | Density (kg/m³) | Report mass (g) | Display (g) |
| --- | ---: | ---: | ---: | ---: |
| A | 4 °C | 999.974948 | 99.9974948 | 99.9975 |
| B | 30 °C | 995.648797 | 99.5648797 | 99.5649 |

The report subtracts **A from B**. Here `99.5648797 − 99.9974948 = −0.4326151 g`, so B has less mass. Swapping the cases reverses the sign. Equal temperatures give a difference of zero. The highest modeled density on the whole-degree grid occurs at 4 °C.

### Precision and limits

The balance can display the same rounded mass in both cases. At 2 °C and 6 °C it shows 99.9943 g, but the model resolves a difference of 0.0240 mg. The [independent fixed-point test](../../tests/density-model.test.mjs) checks all 41 × 41 ordered pairs and the handling of rounding. Extra digits document the arithmetic. They say nothing about the precision of a physical balance.

The exhibit uses the air-free equation only. Dissolved air, container mass, buoyancy, heat transfer and balance errors are outside the calculation. The on-screen balance illustrates the result without reading a physical instrument.

## Provenance checks

- NASA source PDF SHA-256 `d2740e975e70afa269127ba696c5af5ed28d03e3ddae9c9a4d0c44516c3d1d71`
- Extracted JSON SHA-256 `c53d3f287d5d332b5c60b177344682556b479f58466612d5390ffdc29cade08b`
- NISTIR 7383 single-page excerpt SHA-256 `8397281a4246197f21f43467b07c4503baaf0495422524d0f8851d6c1e4067a4`

The absorption archive contains numeric facts in an original JSON layout. It links to the paper and NASA document without bundling their pages or figures. The density reference links to the NIST page. The [water index](index.json) lists these sources alongside the exterior references and their usage notes.
