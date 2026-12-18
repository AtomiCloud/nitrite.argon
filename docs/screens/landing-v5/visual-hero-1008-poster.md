# Hero 1008-pixel DPR3 poster supplemental review

**PASS.** The 1008×672 WebP keeps the same seal, train, window contact, neck paint, track and cloud shapes as the settled artwork. I viewed the original native-size WebP and the poster and matching static SVG composited against cream and dark navy at 1008×672. I also compared the poster, direct SVG, and settled animation frame at the actual 336×224 phone CSS geometry on both backgrounds. The silhouette and painted edges read cleanly, with no visible light or dark halo or broken joint.

The file is 46,546 bytes, SHA-256 `ea26f71f64c8510496ae7c565a5c1c33c885a280b1b38c78ced57880d0e86756`. Regenerating it in memory from the current `design/landing-v5/hero.svg` at the exact 1008×672 geometry with WebP quality 72, alpha quality 60 and effort 6 produced byte-identical output. The SVG SHA-256 is `21daf0fe82da9d2c907b39940cbd2a6fac86881ed21c109d6fa2a5ebec685ad2`.

| Equal-geometry comparison                                      | Premultiplied RGBA RMSE |
| -------------------------------------------------------------- | ----------------------: |
| 1008×672 poster vs direct 1008×672 SVG                         |                 3.01468 |
| 336×224 poster vs direct 336×224 SVG                           |                 2.58524 |
| 336×224 poster vs settled 672×448 animation reduced to 336×224 |                 3.45064 |

At native resolution, the poster's alpha RMSE is 1.47433, its maximum alpha change is 11 on the 0–255 scale, and no pixel gains alpha in the exact transparent area of the SVG. Both cover exactly 366,166 pixels at alpha 128 or higher. At CSS size, small resampling differences against the animated still occur at the antialiased boundary, with a maximum alpha of 16 in pixels where that still is fully transparent. The cream and dark composites show clean edges.

This supplements the previously completed larger-Hero review of the 32 native frames, 44 joint crops and 602 frame hashes, together with its 672×448 and 1200×800 poster checks.
