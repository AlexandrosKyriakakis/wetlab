# How to read the source register

The [catalog](SOURCES.md) lists the evidence behind the teaching room. The [CSV](catalog.csv) has one row for each source ID that appears in the simulator’s source browser. Both use the same category indexes. For example, [rooms/index.json](rooms/index.json) contains the campus listing, the photos used to interpret it and the scale references for the room.

## What counts as a record

A record describes one item used as evidence. Two records can point to the same web page when a drawing and a photograph support different observations. The library counts unique source URLs after removing section and PDF page fragments. It keeps query strings and excludes optional publisher links from that count.

A local file may contain only a figure, a few pages or a transcription. Read the locator and usage note to see what the copy covers. A linked record has no saved source file. Derived models, data conversions, notes, software and generated thumbnails do not add records to the count.

## Fields

| CSV column | Category JSON | Meaning |
| --- | --- | --- |
| `id` | `id` | Stable citation such as `optics-01`. The prefix names the folder. |
| `category` | Folder name | Collection in [the catalog](SOURCES.md). |
| `url` | `url` | Public source URL, including any page or section reference. |
| `publisher` | `publisher` | Institution, company, author or repository credited for the source. |
| `local_path` | `local` | Path from the project root. The JSON stores only the file name within the category. |
| `locator` | `locator` | Page, table, figure, heading or other identifying detail in the original. |
| `title` | `title` | Short identifying title for the item. |
| `use_note` | `note` | What the source supports, often with a measured dimension or limitation. |
| `rights` | `rights` | Attribution, license or private-study note. See the [library guide](README.md). |
| `bytes` | Optional `bytes` | Size of the local copy, in bytes. |
| `sha256` | Optional `sha256` | SHA-256 digest of the local file, in lowercase hexadecimal. |
| `type` | `type` | Photo, drawing, manual, catalogue, data, article or texture. |
| `page_url` | Optional `pageUrl` | Additional context such as a product page for a linked image. |
| `source_file` | `snapshot.file` or `local` | File name when collected, within this category. |
| `source_bytes` | `snapshot.bytes` or computed | Size of the collected file in bytes. |
| `source_sha256` | `snapshot.sha256` or computed | SHA-256 of the collected bytes before any metadata cleanup. |

**How to trace a file.** Search the CSV for its ID. Follow `url` to the original and use `locator` to find the figure or table. If `local_path` is empty, use the publisher link. A blank `source_file` means the citation was collected as a link. The optional `snapshot` object records a saved file when the local copy differs or is omitted. Credits and usage notes describe the source even when only its link appears here.

The generator computes file size and digest for every local record. It compares them with any pre-existing values in the category JSON. The path, size and digest are blank for links without a local copy. Checksums cover the saved bytes, which may differ from a full original publication.

The CSV uses UTF-8, commas and LF line endings. Its text fields use double quotes and double embedded quotation marks. To protect spreadsheet readers, the generator prefixes a single apostrophe to fields that could be interpreted as formulas. The JSON keeps the source wording.

## Reproduce the inventory

From the project directory, `node scripts/catalog.mjs --check` compares the register with the current indexes and files without changing anything. After an intentional source update, `node scripts/catalog.mjs` regenerates both the CSV and the catalog page. Neither command contacts publishers.
