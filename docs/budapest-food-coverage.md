# Где поесть в Будапеште

Разобран весь доступный экспорт [«В Будапеште есть»](https://t.me/foodbudapest) за **5 октября 2022 — 16 декабря 2026 года**. Проверка заведений проведена 20 декабря 2026 года. В архиве были длительные паузы. В 2025 году всего два текста. О смене владельца сообщается в [посте 968](https://t.me/foodbudapest/968). Оценки разных лет могут принадлежать разным людям.

| Год | Сообщения | С текстом | Есть места на карте | Только спорные или исключённые | Пропущено с причиной | Мест по фильтру года |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [2022](../data/budapest-food/review-2022.json) | 198 | 39 | 19 | 8 | 12 | 19 |
| [2023](../data/budapest-food/review-2023.json) | 516 | 109 | 59 | 22 | 28 | 65 |
| [2024](../data/budapest-food/review-2024.json) | 201 | 31 | 18 | 10 | 3 | 21 |
| [2025](../data/budapest-food/review-2025.json) | 3 | 2 | 2 | 0 | 0 | 3 |
| [2026](../data/budapest-food/review-2026.json) | 170 | 63 | 27 | 27 | 9 | 26 |
| Весь экспорт | 1 088 | 244 | 125 | 67 | 52 | 122 |

В итоговой строке места подсчитаны один раз за все годы. 844 сообщения без текста перечислены в `withoutText` по ID и дате. Изображения без подписей не распознавались. Служебное событие создания канала 4 октября не входит в число сообщений. Во всех 244 публикациях проверены текст и встроенные ссылки. Дословных переизданий нет. 204 публикации содержат ссылки, всего 343 ссылки на 312 разных адресов, включая 164 короткие ссылки Google Maps, 99 ссылок Telegram, сайты заведений, социальные сети и бронирование. Проверено наличие текста у всех 244 прямых ссылок на посты через Telegram Embed.

## Что попало в каталог

Единица подсчёта — заведение или конкретный филиал в черте города. Из 140 кандидатов на карту вошли 122, для 13 установлено закрытие или смена концепции, ещё для 5 не подтверждена работа по указанному адресу или доступность рекомендованного предложения. [Реестр исключений](../data/budapest-food/excluded.json) содержит причины и источники. Случайные упоминания, мероприятия, реклама, отрицательные оценки, другие города и рекомендации без доступной посетителям точки зафиксированы отдельно в годовых решениях. Они не увеличивают число кандидатов.

Из 28 повторно упомянутых кандидатов 26 есть на карте. Пять мест получили по два самостоятельных отзыва. Всего у карточек 156 связей с публикациями. Сюда входят 113 отзывов, одна дегустация по приглашению, 24 упоминания, 9 новостей, 4 результата читательского опроса, 4 ссылки на рекомендацию сети и одна критическая заметка. Например, у Lui есть и [неудачный круассан](https://t.me/foodbudapest/476), и [удачный киш](https://t.me/foodbudapest/493). Отдельно показан [опрос о гиросе](https://t.me/foodbudapest/420). Для [Levendula](https://t.me/foodbudapest/327) автор предлагает искать ближайшую точку. Взяты четыре адреса, для которых официальный список совпал с отдельными объектами OpenStreetMap. Это один отзыв о сети без привязки визита к филиалу.

| Категория | Мест | Категория | Мест |
| --- | ---: | --- | ---: |
| Рестораны | 50 | Стритфуд | 20 |
| Кафе и кофе | 16 | Завтраки | 16 |
| Выпечка и десерты | 13 | Бары | 4 |
| Магазины | 2 | Рынки | 1 |

| Район | II | III | V | VI | VII | VIII | IX | X | XI | XIII | XIV | XVIII |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Мест | 5 | 2 | 25 | 32 | 26 | 9 | 6 | 1 | 4 | 7 | 4 | 1 |

Для 11 мест в тексте или хештеге есть явная оценка «бюджетно». Это оценка на дату отзыва. Для остальных ценовой уровень не присваивался. Рынок Chinatown, Fellini и Mikrokosmos отмечены как сезонные. В карточках приведён результат датированной проверки, расписание в реальном времени не отслеживается.

Координаты 107 точек сверены с [OpenStreetMap](https://www.openstreetmap.org/copyright) через Overpass. Остальные взяты из 11 картографических ссылок канала и четырёх справочных страниц. У шести мест точность ограничена зданием или его входом. У всех 122 есть адрес, источник координат и отдельная ссылка для проверки работы, у 89 есть ссылка на страницу заведения. В основе карты стандартные тайлы [OpenStreetMap](https://operations.osmfoundation.org/policies/tiles/). Данные OSM распространяются по [ODbL](https://opendatacommons.org/licenses/odbl/1-0/). Адреса и координаты можно получить в [JSON каталога](../site/budapest-food/data/places.json).

## Как обновить карту

1. Сохраните полный экспорт Telegram Desktop в формате JSON вне репозитория. Подготовьте работу командой `python3 -X utf8 scripts/budapest-food.py prepare "<путь к result.json>" --batches 3`. Скрипт последовательно читает сообщения канала, группирует точные совпадения по хешу текста и встроенных ссылок, затем распределяет похожие заметки и общие ссылки Google Maps между партиями. Используются потоковый разбор и группировка Wren Japan.
2. В игнорируемом каталоге `.cache/budapest-food/` проверьте `changes.json`. Ключи `missing`, `changed`, `new`, `reprints` показывают исчезнувшие ID, правки, новые тексты и точные переиздания. При пропусках сначала проверьте полноту экспорта. Изучите `batch-*.jsonl`, свежие заметки в первую очередь. Не публикуйте эти файлы. Сохраните решения перед повторным запуском, он заменяет локальные черновики.
3. Черновики `review-ГГГГ.json` уже содержат даты, ID, отпечатки и перенесённые по совпадениям решения. Для новых текстов заполните `places` (ID места → роль), `excluded` (ID исключённых кандидатов), `issues` (пары «упоминание, причина») или `skip` (причина пропуска всего поста). Перенесите решение одной новой заметки на все её точные издания. Пустое решение не пройдёт проверку. Сверьте изменения и перенесите готовые годовые файлы в `data/budapest-food/`.
4. До внешней проверки сведите кандидатов по названию, вариантам написания, адресу, ссылкам, CID и координатам. Для переезда уточните преемственность, для филиалов сохраните разные ID. Старые ID остаются стабильными. Проверяйте новые отзывы о ранее известных местах, закрытия, перерывы, переезды и доступность конкретного предложения. В `excluded.json` синхронизируйте список `posts` для закрытых и спорных точек. Периодически возвращайтесь к ним и к сезонным заведениям.
5. Обновите редакционные поля карточек `site/budapest-food/data/places.json`, включая `note`, `source`, `check`, `checkedAt` и `geo`. Роли в истории — `review`, `invited`, `mention`, `critical`, `news`, `chain`, `poll`. Только первые две считаются самостоятельными отзывами. У повторного издания того же текста появится `reprintOf` со ссылкой на ID первого выпуска. Фильтр года использует всю историю. Сортировки учитывают только публикации выбранного года.
6. Синхронизируйте историю и проверьте результат. Обновите статистику здесь и версии данных в JS и подключений на странице при публикации.

```sh
python3 -X utf8 scripts/budapest-food.py sync "<путь к result.json>"
python3 -X utf8 scripts/budapest-food.py check "<путь к result.json>"
python3 scripts/check_site.py
node --check site/budapest-food/app.js
```

Команда `sync` заполняет `first`, `last`, `reviews`, `reprints` и `publications` из годовых решений. С экспортом проверяется каждый ID, дата и отпечаток, без него доступна автономная сверка сайта и реестров. Ни одна команда не отправляет изменения на сервер.

## Обложка

Встроенный imagegen, [файл обложки](../site/budapest-food/cover.jpg). Промпт генерации сохранён для повторного использования.

<details>
<summary>Промпт</summary>

Extra wide cinematic 3:1 borderless panorama illustration, for a Budapest food guide masthead. A beautiful sophisticated mid-century Hungarian travel poster, rich textured screenprint on dark forest green, crisp shapes and fine engraved details. Wide view from a riverside cafe terrace across the Danube to the accurately recognizable long symmetrical Hungarian Parliament with ornate spires and prominent central red dome, warmly lit cream and glowing orange facade, the dome at 67% of frame width. Late sunset sky from petrol green to apricot, an ochre setting sun, tiny swallows, glistening golden reflections in the dark jade river. Elegant foreground on the far right only, a small round outdoor table with a steaming red coffee cup, croissant on a cream plate, dark green leaves framing the corner. Small distant river boat. Asymmetric composition with LEFT 42% mostly dark forest green empty space from a silhouetted canopy and distant green Buda hills, receding and softly continuous into the vista on right, ideal for a title to be added later. Focal elements in middle horizontal band, leave room for top and bottom cropping. Warm luminous, artisanal, distinctive, restrained palette, high-end editorial illustration, subtle paper grain. Absolutely NO lettering, NO text, NO logos or watermark, no frame or border. Very wide landscape.

</details>
