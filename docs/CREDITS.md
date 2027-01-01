# Credits and licenses

Wetlab presents Moneta, an independent teaching model. The [source library](../references/README.md) documents each exhibit. Product names identify design references. The organizations and creators credited here have no implied affiliation with this project.

Use the [catalog](../references/SOURCES.md) to locate a source by ID. The [CSV](../references/catalog.csv) records the publisher, page or figure, use, individual terms and file checksums. For citations without a bundled copy, the rights notes describe the source material at the publisher.

## Room and equipment

The [ScaleLab 6 listing](https://www.babraham.com/availability/scalelab-6-moneta/) and [letting plan](https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg) from Babraham Research Campus informed the layout. The model estimates scale from the advertised 600 ft². Equipment, finishes and some room details are illustrative. See the [equipment register](../src/products.js) for individual sources.

The [arm model](../references/robot/fr3-lite.glb) adapts [Franka Robotics’ visual meshes](https://github.com/frankarobotics/franka_description/tree/7aeeddc449edf8d62b594f9e36a81da53e7796f9/meshes), © 2024 Franka Robotics GmbH. The package notice is © 2023 Franka Robotics GmbH. The conversion sets a display pose and materials, normalizes surface normals, removes degenerate geometry and reduces the triangle count with [meshoptimizer](https://github.com/zeux/meshoptimizer), © Arseny Kapoulkine, MIT. Keep the [Apache 2.0 license](../references/robot/LICENSE) and [notice](../references/robot/NOTICE) with the model.

The [robot folder](../references/robot/README.md) contains all ten source meshes, the full-resolution model and conversion scripts. The [scale notes](../references/rooms/README.md) distinguish published measurements from estimates.

## Images and lighting

The [lighting assets](../assets/lighting/) include precomputed shadows, indirect lighting, reflections and a courtyard view. [Poly Haven](https://polyhaven.com/license) supplies the following sources under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/).

- Savva Zakharov’s [Quadrangle Cloudy](https://polyhaven.com/a/quadrangle_cloudy) provides the view through the windows.
- Grzegorz Wronkowski’s [White Studio 04](https://polyhaven.com/a/white_studio_04) provides studio lighting and fallback reflections.
- Amal Kumar’s [Terrazzo Tiles](https://polyhaven.com/a/terrazzo_tiles) and [White Stucco](https://polyhaven.com/a/white_stucco) supply the floor and wall normal maps.

The [materials guide](../references/materials/README.md#credits) credits the additional CC0 assets, including Ash Veneer by Jenelle van Heerden, Greenwich Park 02 by Andreas Mischok and surface photographs by Sisters.seamless and BlackWhite.Pictures.

The following images retain their individual terms. JPEG camera and editing metadata were removed where present, preserving the original pixels.

| Image and source | Credit | Terms |
| --- | --- | --- |
| [Quartz-rich sandstone, two versions](https://commons.wikimedia.org/wiki/File:0110061_qtz-wacke_matrix_qtz_20x_XPL.jpg#filehistory) | © M.C. Rygel via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Parts of the large bowel, CRUK 329](https://commons.wikimedia.org/wiki/File%3ADiagram_showing_the_parts_of_the_large_bowel_CRUK_329.svg) | Cancer Research UK via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Colon, low mag](https://commons.wikimedia.org/wiki/File%3AColon%2C_low_mag.jpg) | CoRus13 via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Colorectal adenocarcinoma, low mag](https://commons.wikimedia.org/wiki/File%3AColorectal_adenocarcinoma_--_low_mag.jpg) | Nephron via Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [Healthy Human T Cell](https://commons.wikimedia.org/wiki/File:Healthy_Human_T_Cell.jpg) | NIAID / NIH | US public domain per source record |
| [UG Chemistry lab](https://commons.wikimedia.org/wiki/File:UG_Chemistry_lab.jpg) | TheVyomanaut via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [MUIC chem lab](https://commons.wikimedia.org/wiki/File:MUIC_chem_lab.jpg) | Nalatpohn via Wikimedia Commons | [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) |
| [Chemistry laboratory2](https://commons.wikimedia.org/wiki/File:Chemistry_laboratory2.jpg) | Cjp24 via Wikimedia Commons | [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) |
| [Antibodies](https://doi.org/10.2210/rcsb_pdb/mom_2001_9) and [two PD-1 illustrations](https://doi.org/10.2210/rcsb_pdb/mom_2016_12) | David S. Goodsell, RCSB Protein Data Bank. Converted from TIFF to PNG without changing RGB values. | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) |
| [Tasuku Honjo and James P. Allison, 2018](https://www.flickr.com/photos/bnsd/46207773701/) | Bengt Nyman via Wikimedia Commons | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/) |
| [Digestive tract illustration](https://www.niddk.nih.gov/news/media-library/17840) | National Institute of Diabetes and Digestive and Kidney Diseases, National Institutes of Health | Copyright free per the NIDDK Media Library |

The microscope comparison aligns view B by shifting it two pixels left and six pixels up. It can scale, crop and overlay markers on both views. The tissue and cell images are independent teaching examples, unrelated to trial participants.

## Data and narration

- The [glass filter readings](../references/optics/measurements.csv) come from Tables 10a–c of [NIST SP 260-116](https://doi.org/10.6028/NIST.SP.260-116) by R. Mavrodineanu and colleagues. The [optics guide](../references/optics/README.md) identifies the NIST table excerpts, diagrams and photographs. Credit the National Institute of Standards and Technology.
- The [water coefficients](../references/water/absorption.json) follow [Pope and Fry](https://doi.org/10.1364/AO.36.008710) and the [NASA Goddard correction to Table 1.1](https://oceandata.sci.gsfc.nasa.gov/files/resources/docs/technical/volivch1err1.pdf#page=3). The water mass calculation uses [NISTIR 7383, GLP 10, Equation 1](https://www.nist.gov/system/files/documents/2017/05/09/NISTIR_7383_2013-04-24_2015-01-14.pdf#page=14).
- The [ivacaftor archive](../references/evidence/index.json) and [KEYNOTE-177 reading](../references/oncology/index.json) cite public sources. The [study film](../assets/study/review.mp4) illustrates [published group results](../references/oncology/record.json).
- Iris’s [prepared narration](../assets/voice/) uses the synthetic `af_heart` preset from [Hexgrad’s Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M) via the [ONNX Community export](https://huggingface.co/onnx-community/Kokoro-82M-v1.0-ONNX), Apache 2.0. Model weights are separate.
- The [room sounds](../references/audio/README.md) use edited CC0 Freesound recordings by thaighaudio, FOSSarts, MWsfx, mm4wood and SpliceSound.

## Browser software

The [package lock](../package-lock.json) pins versions. The following notices cover components bundled for the browser.

| Component | Terms |
| --- | --- |
| Three.js | [MIT](../references/licenses/three.txt) |
| N8AO | [CC0 1.0](../references/licenses/n8ao.txt) |
| postprocessing | [zlib](../references/licenses/postprocessing.txt) |
| Lucide and Feather-derived icons | [ISC and MIT](../references/licenses/lucide.txt) |
| Inter Variable | [SIL Open Font License 1.1](../references/licenses/inter.txt) |
| IBM Plex Mono | [SIL Open Font License 1.1](../references/licenses/ibm-plex-mono.txt) |
