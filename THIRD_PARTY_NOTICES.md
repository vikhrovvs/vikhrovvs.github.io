# Third-party data

The generated graph data is based on **Russian Word Frequency Lists for Children** by Digital Pushkin Lab, compiled from DetCorpus.

- Source: https://github.com/Digital-Pushkin-Lab/Russian-Word-Frequency-Lists-for-Children
- License: CC0 1.0 Universal
- Fields used: lemma and normalized frequency (items per million, `ipm`)
- Transformation: the first 20,000 valid Cyrillic lemmas of length 2–14 were grouped by sorted-letter signature; graph edges were precomputed from signatures.

The Google Fonts loaded by the demo are Onest and Manrope. They are distributed under the SIL Open Font License.

## Cake viewer

The cake page bundles [SuperSplat Viewer 1.44.0](https://github.com/playcanvas/supersplat-viewer/tree/v1.44.0) and PlayCanvas Engine 2.24.3. Their licenses and bundled decoder notices are in [site/cake/licenses](site/cake/licenses/). The scene was reconstructed locally using [PERF-GS](https://github.com/electronicarts/perf-gs).

## Япония на карте

Спасибо [Wren Japan](https://t.me/wrenjapan) за рекомендации. В карточках приведены пересказы и ссылки на исходные посты.

- [Leaflet 1.9.4](https://leafletjs.com/) — BSD-2-Clause, текст лицензии находится в `site/wren-japan/vendor/LICENSE.txt`.
- Обзорная геометрия подготовлена из границ стран 1:50m и административных границ 1:10m [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) (public domain). Контуры обрезаны по Восточной Азии, границы префектур упрощены.
- Детальная карта — © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Тайлы загружаются при просмотре согласно [условиям сервиса](https://operations.osmfoundation.org/policies/tiles/).
- Английская детальная карта использует подложку GSI `pale2` и английские названия из слоя `experimental_multil`. Сайт размещает подписи поверх подложки в Leaflet. [Многоязычная карта Geospatial Information Authority of Japan](https://www.gsi.go.jp/kokusaikoryu/kokusaikoryu-e31032.html).
- Иллюстрация на обложке создана специально для проекта с помощью ImageGen.
- Слой территорий [areas.geojson](site/wren-japan/data/areas.geojson) распространяется по [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Он включает упрощённые контуры © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) и редакционные приближения. Исходные идентификаторы картографических контуров указаны в свойстве `osm`.

## Где поесть в Niseko

- [Leaflet 1.9.4](https://leafletjs.com/) использует [лицензию BSD-2-Clause](site/wren-japan/vendor/LICENSE.txt).
- [Данные схемы](site/niseko-food/map.json) © [участники OpenStreetMap](https://www.openstreetmap.org/copyright), доступны по [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Из снимка от 22.12.2026 выбраны линии трасс, подъёмников, водотоков, улиц и контуры зданий. Координаты округлены, классы объединены, подписи сокращены и уточнены по [Niseko United](https://www.niseko.ne.jp/en/niseko-lift-status/).
- [Рельеф](site/niseko-food/relief.webp) рассчитан по данным высот DEM10B [地理院タイル · 国土地理院](https://maps.gsi.go.jp/development/ichiran.html) с собственным затенением и горизонталями. [Условия использования GSI](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html).
- Фотографии загружаются напрямую с внешних сайтов. Ссылки на снимки, сайты заведений и публикации перечислены в [каталоге](site/niseko-food/places.json) и в карточках. Для подбора блюд и проверки филиалов использованы меню ресторанов, [Experience Niseko EATS 2026/27](https://www.experienceniseko.com/magazine/eats-2026-27-2), [Powderlife](https://www.powderlife.com/niseko-japan/restaurant-bar-guide/) и другие местные справочники. В карточках приведена выборка названий и цен на русском языке.

## Shirakawa-go

- Three.js r180 is bundled locally with its [MIT license](site/shirakawa-go/LICENSE.txt).
- © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright). The [projected route, footprints, fields, ponds and roads](site/shirakawa-go/osm.json) are offered under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Snapshot 2026-12-14. SHIRAKAWA clipped and projected the features, computed the route and estimated road widths and roofs.
- 出典：[国土地理院最適化ベクトルタイル](https://github.com/gsi-cyberjapan/optimal_bvmap) and [地理院タイル](https://maps.gsi.go.jp/help/use.html). SHIRAKAWA processed the terrain and vector layers for this illustrative model and its cover, including interpolated heights, estimated water levels and a smoothed hillside road. [GSI terms](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html).
