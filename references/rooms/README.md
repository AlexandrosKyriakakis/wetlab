# Reading the ScaleLab 6 drawing

The [Babraham Research Campus listing](https://www.babraham.com/availability/scalelab-6-moneta/) gives **600 ft²** for ScaleLab 6 in Moneta. Its [letting plan](https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg) shows the shape of the suite. The model uses both sources to estimate dimensions. The listing gives no surveyed lengths for the individual walls.

Open the [publisher’s drawing](https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg) in a browser and find the turquoise area marked **6**. Chromium displays the black furniture lines beneath the colour. Some image viewers hide them. The estimates below refer only to this suite.

## What the area means

The coloured boundary extends across parts of the walls. The advertised area therefore serves as a scale reference. A visitor sees a smaller space between the inner wall faces.

| Feature | Estimated size | How to read it |
| --- | --- | --- |
| Widest and longest interior spans | 5.83 × 8.39 m | The outline has a corner recess at the entrance. |
| Entrance recess | 0.75 × 1.43 m | This cuts into the surrounding rectangle. |
| Area inside the simplified outline | About 47.8 m² | Includes the inner room, partition and furniture. The space available for walking is smaller. |
| Central bench | 1.43 × 3.99 m | Measured from the free end up to the face of the window bench. |
| Window bench depth | 0.77 m | The central bench meets this run. |
| Two square outlines near the entrance | 0.77 m on each side | Their identities are unspecified. The simulator places the refrigerator and incubator here. |

## How to reproduce the scale

1. In the [SVG source](https://babraham.com/media/0ovc3at2/monteta_scalelab6_261118-outlines.svg), locate the polygon with class `st2` whose first point is `478.2 333.9`. Its bounding box runs from 478.2 to 623.2 horizontally and 300.0 to 509.6 vertically.
2. Use the polygon vertices in order. The shoelace formula gives **29,681.09 square drawing units**. Using the full bounding rectangle would count space outside the highlighted area.
3. Convert the listing area to square metres with `600 × 0.3048² = 55.741824`. Assuming uniform scale, one drawing unit spans `sqrt(55.741824 / 29681.09) ≈ 0.04333618` metres.
4. The model turns the drawing 180° so the viewer looks toward the windows from the entrance. For drawing coordinates `u, v` and the scale above, use `X = (550.7 − u) × scale` and `Z = (404.8 − v) × scale`. The vertical axis is Y.
5. Approximate the interior with 134.5 × 193.6 drawing units, removing a 17.4 × 32.9 unit corner recess. The central bench projects 92.1 units from the window bench and spans 33.1 units across. These measurements follow the centre of the printed lines.

## Where interpretation enters

The campus drawing gives a horizontal layout. It leaves wall heights, worktop heights, ceiling details and the identities of unlabelled blocks open to interpretation. The model uses the smaller room as an observation space. The equipment, teaching displays and fitted details illustrate one possible arrangement.

Several photos in the [reference register](index.json) are labelled ScaleLab 5. They show finishes, windows and furniture in the same building. The manufacturer sheets provide comparison dimensions for individual products. Neither source confirms which fixtures are installed in ScaleLab 6.

## What to look for on a walk

| Detail | Campus evidence | How the model interprets it |
| --- | --- | --- |
| Window blinds | [Horizontal slats and cords](https://www.babraham.com/media/1araw3qp/moneta_scalelab5-2.jpg?width=1900) and a [raised office blind](https://www.babraham.com/media/wwjphkkj/moneta_office1-1.jpg?width=1000) | The slats stack on the rising bottom rail. Their curved profile and 25 mm width come from a [Luxaflex CleanPlus comparison](https://images.salsify.com/image/upload/s--hZqLf5iz--/c_limit,w_600,h_600/d9c7ebe6a1aadd66803af556235fad265813e7f2.jpg). |
| Interior door | [ScaleLab 5 side room](https://www.babraham.com/media/rvzdgrdh/moneta_scalelab5-4.jpg?width=1900) | A narrow pane has mitred timber trim. The model shows a round fitting below a metal push plate, a kick plate near the floor and a lever on the unseen reverse face. |
| Ceiling | [Moneta ceiling detail](https://www.babraham.com/media/kfqhjdy5/moneta8636.jpg?width=1900) and the [view through the observation window](https://www.babraham.com/media/1araw3qp/moneta_scalelab5-2.jpg?width=1900) | The bands divide the lit panels. Two different square air fittings use the [24-vane TROX VDW](https://www.troxuk.co.uk/ceiling-swirl-diffusers/vdw-db9e30c79e400fb8) and the [perforated TROX ADLQL](https://www.troxuk.co.uk/ceiling-diffusers/adlql-b33a68d255c06bca) as visual references. |

The calculated scale has extra digits for reproducibility. The source area may be rounded, the highlighted boundary is approximate and the drawing has no independent length check. The model cannot certify actual room dimensions, clearances or equipment fit.

Babraham Research Campus published the original drawing. See the [register](index.json) for source links, photo credits and rights notes.
