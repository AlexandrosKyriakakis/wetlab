# Wetlab source library

[Browse all 291 citations](SOURCES.md) · [Search the CSV](catalog.csv) · [Column guide](FORMAT.md) · [Credits and licenses](../docs/CREDITS.md)

Open **Sources** in Wetlab to search by title, publisher or ID. To follow a number back to its source, try `optics-01`. Find the 1992 row in Table 10b of the [NIST tables](optics/NIST-SP260-116-Tables10abc.pdf), then compare the value at 546.1 nm with the [transcribed readings](optics/measurements.csv). Both report 18.40% for the nominal 20% filter.

## Explore the data

| Topic | Data | How to read it |
| --- | --- | --- |
| Glass filters | 285 readings in [CSV](optics/measurements.csv) and [JSON](optics/measurements.json) | [Tables, units and checks](optics/README.md) |
| Water | [61 wavelength and absorption pairs](water/absorption.json) | [Transmission and density calculations](water/README.md) |
| Discovery evidence | [Five evidence cards](evidence/stages.json) and [public identifiers](evidence/ivacaftor.json) | [Sources for each card](evidence/README.md) |
| Trial reading | [Published group results](oncology/record.json) | [Reports and definitions](oncology/README.md) · [Illustration credits](primer/illustrations.json) |
| Room and equipment | [Floor plan measurements](rooms/README.md) · [Instrument dimensions](instruments/README.md) | [Visual meshes and model conversion](robot/README.md) |
| Images and sound | [Anatomy atlas](atlas/index.json) · [Medicine illustrations](primer/index.json) | [Materials and light](materials/README.md) · [Sound edits](audio/README.md) |

## What the catalog covers

The 19 collections contain **291 records**. The original collection included 217 saved files and 74 citations recorded as links. This repository includes 62 of the indexed files alongside the derived datasets and models. For 155 items, including manufacturer photos, drawings and catalog excerpts, follow the publisher links. Their usage notes, file names and original checksums are in the CSV. The [supplement](supplement.json) identifies two additional robot gallery images and the full NIST water report separately.

Each category’s `index.json` supplies both the app and the catalog. An empty `local` field means the app opens the publisher link. Read the rights and attribution for each item before reusing it. To verify the included files and the catalog offline, run `node scripts/catalog.mjs --check` from the project root.
