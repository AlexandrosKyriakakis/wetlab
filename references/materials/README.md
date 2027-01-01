# Daylight and finishes

The [register](index.json) contains 18 records. Sixteen local files carry [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). The other two records cover a copyrighted Forbo swatch kept for private comparison and a link to the manufacturer’s specifications. Each local record includes the original source, creator, size and SHA-256 checksum.

The room outline comes from the [campus plan](https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg). Photographs of [Moneta](../rooms/index.json) show the appearance of the building, including neighbouring ScaleLab 5. The selected surfaces and exterior view illustrate one possible appearance. The site’s actual flooring supplier, window view and light levels remain unverified.

## What appears in the model

### Silver grey floor

The [Forbo Sphera Element 50008 swatch](https://media.forbo.com/productimages/big/180811_50008.webp) shows small flecks against a pale ground. [Forbo’s specifications](https://www.forbo.com/flooring/en-gl/products/homogeneous-vinyl/sphera-element/sphera-element/b7uc4m?dnr=50008) list a 2 mm sheet, 2 m wide, with a light reflectance value of **47%**. That percentage describes the product. The photograph has no reliable physical scale.

The [floor generator](../../src/scene/finish.js) creates a new 1,024 × 1,024 pixel pattern from several layers of noise and fine flecks. It uses 47% as a reflectance target and repeats the pattern about every 0.53 m. The repeat is a visual choice independent of the sheet width. The 540 × 520 pixel swatch belongs to Forbo Flooring Systems. No swatch pixels go into the floor texture, GLB or Blender project.

The floor and walls also use **normal maps**. These images change how light catches small surface details without adding individual bumps to the geometry. Only the [Terrazzo Tiles normal](floor-normal.jpg) and [White Stucco normal](wall-normal.jpg) from the texture sets below appear in the [walkthrough](../../src/world.js). Their colour photographs and roughness maps remain available for comparison.

### Daylight and reflections

Savva Zakharov’s [Quadrangle Cloudy](https://polyhaven.com/a/quadrangle_cloudy) supplies the overcast view outside the windows. The browser conversion extracts a 4,096 × 2,688 pixel section from the 8K original. The [walkthrough](../../src/scene/courtyard.js) projects it onto a curved surface with an estimated 18 m radius. This lets the scenery move relative to the window frames as you walk.

Reflections use a separate [capture of the virtual room](../../assets/lighting/interior.hdr) at 2,048 × 1,024 pixels. It includes the window frames, ceiling panels and benches.

| Original panorama | Dimensions in pixels | Use |
| --- | ---: | --- |
| [Quadrangle Cloudy, 8K](courtyard-8k.hdr) | 8,192 × 4,096 | Main exterior source for the browser and Blender |
| [Quadrangle Cloudy, 2K](window.hdr) | 2,048 × 1,024 | Browser background and lower-resolution fallback |
| [White Studio 04](room.hdr) | 1,024 × 512 | Neutral reflections during room capture and as a fallback |
| [Greenwich Park 02](park.hdr) | 2,048 × 1,024 | Alternative outdoor setting retained for comparison |

All four source files are full spherical panoramas in Radiance HDR format. The project keeps the source files separately from the [derived lighting files](../../assets/lighting).

## Texture sets and comparison photographs

The three Poly Haven sets include colour in sRGB and linear normal and roughness data. Their original repeat sizes come from the [Poly Haven catalogue](https://api.polyhaven.com/assets). The listed sizes describe the source sets. The renderer sets the apparent grain size independently.

| Reference | Local files | Dimensions in pixels | Source scale or purpose |
| --- | --- | ---: | --- |
| Terrazzo Tiles | [Colour](floor-color.jpg) · [Normal](floor-normal.jpg) · [Roughness](floor-rough.jpg) | 2,048 × 2,048 | 2 m square repeat. The normal map gives the vinyl subtle relief. |
| White Stucco | [Colour](wall-color.jpg) · [Normal](wall-normal.jpg) · [Roughness](wall-rough.jpg) | 1,024 × 1,024 | 1.998 m square repeat. The normal map gives the paint a fine texture. |
| Ash Veneer | [Colour](ash-color.jpg) · [Normal](ash-normal.jpg) · [Roughness](ash-rough.jpg) | 1,024 × 1,024 | 1 m square repeat. Alternative furniture finish. |
| Pale speckled stone | [Marble](pale-speckle.jpg) | 1,834 × 1,834 | Alternative floor photograph. Scale unknown. |
| Worn stainless steel | [Seamless surface](metal-color.jpg) | 1,333 × 1,333 | Wear comparison. Scale and reflectance unknown. |
| Brushed metal | [Close-up](brushed-detail.jpg) | 3,000 × 2,000 | Directional highlight comparison. Alloy unspecified. |

## Credits

- Amal Kumar made [Terrazzo Tiles](https://polyhaven.com/a/terrazzo_tiles) and [White Stucco](https://polyhaven.com/a/white_stucco). Jenelle van Heerden made [Ash Veneer](https://polyhaven.com/a/ash_veneer).
- Grzegorz Wronkowski made [White Studio 04](https://polyhaven.com/a/white_studio_04), Savva Zakharov made [Quadrangle Cloudy](https://polyhaven.com/a/quadrangle_cloudy) and Andreas Mischok made [Greenwich Park 02](https://polyhaven.com/a/greenwich_park_02). The [Poly Haven licence](https://polyhaven.com/license) covers the original asset files.
- Sisters.seamless published the [speckled marble](https://commons.wikimedia.org/wiki/File:Cream_spotted_speckled_clean_marble_seamless_texture.jpg) and [steel surface](https://commons.wikimedia.org/wiki/File:Dark_grey_stainless_steel_heavily_scratched_worn_seamless_metal_surface_texture.jpg) photographs on Wikimedia Commons under CC0 1.0.
- [BlackWhite.Pictures](https://blackwhite.pictures/image/brushed-metal-texture-photos-3324) released the brushed metal detail under CC0 1.0.
- © Forbo Flooring Systems. The swatch and specification records are materials-16 and materials-17. See the [project credits](../../docs/CREDITS.md) for the other model assets.
