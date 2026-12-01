# BLACKOUT 72 · GamesUp42 R&D

Материалы для самостоятельной проверки и заполнения [официальной анкеты](https://gamesup42.com/hr-game-prototype/#brief).

## Поля анкеты

| Поле | Материал |
|---|---|
| Название | BLACKOUT 72 / «Последний свет» |
| Жанр | Turn-based tactics / resource management / survival roguelite |
| Движок и технологии | HTML5, TypeScript, React, SVG, Vite, Web Audio API. Симуляция и сохранение работают в браузере. |
| Идея и коммерческий потенциал | Готовые тексты ниже. Подробный расчёт — в [коммерческом анализе](COMMERCIAL_ANALYSIS.md). |
| Доступный контент, минут | Четыре сектора, 24 хода. Цель первого прохождения — 35–50 минут. Число для анкеты следует взять из внешнего плейтеста с замером активного времени. |
| Полная версия, месяцев | 6. Два производственных сотрудника и подрядчики. [План](DEVELOPMENT_PLAN.md). |
| Ссылка на веб-прототип | https://columbiec.github.io/blackout72/ |
| Ссылка на ванпейджер | [RU](https://columbiec.github.io/blackout72/onepager.html) · [EN](https://columbiec.github.io/blackout72/onepager-en.html) · [PDF RU](https://columbiec.github.io/blackout72/media/blackout72-onepager-ru.pdf) · [PDF EN](https://columbiec.github.io/blackout72/media/blackout72-onepager-en.pdf). |
| Ссылка на исходный код | https://github.com/Columbiec/blackout72 |
| Используемые AI-инструменты | OpenAI Codex и его субагенты, OpenCode (DeepSeek V4.1 Flash Free), OpenAI ImageGen. |
| Как использован AI | Готовый фактологический текст ниже. |

## Описание идеи и коммерческого потенциала · RU

Геомагнитная буря погасила город. У диспетчера 72 часа, ограниченное топливо и три рабочих действия на ход. Игрок управляет сетью, чтобы удержать больницы, водоснабжение и связь. Прогноз показывает маршруты питания и возможные отказы. Линия на пределе нагревается, а её отключение перегружает соседние маршруты. Иногда для спасения больницы нужно оставить другой район без энергии. Кампания учит этому через четыре разные карты, а режим нового кризиса меняет начальные условия и события.

Для Steam это компактная тактика без боя с повторяемыми сетевыми задачами. План — бесплатный браузерный прототип и Steam-демо как точки входа, полная версия с двумя городами и режимом кризисов. Гипотеза цены США — $12.99. Объём рассчитан на шесть месяцев работ с небольшой командой.

## Concept and commercial potential · EN

A geomagnetic storm has knocked out the city. The dispatcher has 72 hours, limited fuel, and three work actions per turn. The player runs the emergency grid to keep hospitals, water pumps, and radio links online. The forecast shows power routes and possible failures. A cable at capacity heats up, and if it trips, the extra load can bring down another route. Keeping a hospital online may mean cutting power to a district. Four campaign maps introduce the rules, while a seeded crisis mode changes the starting conditions and events.

On Steam we would position BLACKOUT 72 as a compact, combat-free tactics game built around replayable grid problems. The browser prototype and a Steam demo would be free. The paid release would offer two cities and a seeded crisis mode. The proposed US test price is $12.99. The scope is planned for six months with a small team.

## Elevator pitch

- **RU.** Помощь прибудет через 72 часа. Ваша работа — не дать городу погаснуть. Видите, какая линия перегорит следующей? Решите, куда пойдёт последнее питание.
- **EN.** Help is 72 hours away. Keep the city alive. See which cable will fail next and decide where the last units of power go.

## Как использовался AI

Требования, проектное название, сеттинг и перечень результатов были предоставлены владельцем в техническом задании. Codex спроектировал и реализовал прототип, а его субагенты работали над контентом, игровым интерфейсом и материалами проекта. Финальный проход по балансу, адаптивности, тестам и отчётам выполнен в OpenCode (DeepSeek V4.1 Flash Free). ImageGen создал иллюстрацию города для ключевого арта. Коммерческие показатели проверены по Steam API и карточкам игр. Проверки реализации и ограничения описаны в [AI_USAGE.md](AI_USAGE.md) и [TEST_REPORT.md](TEST_REPORT.md). Перед отправкой заявки владелец сверяет формулировки со своей реальной ролью, проверяет игру лично и подтверждает только измеренную продолжительность.

## Материалы для показа

- [Ванпейджер RU в Markdown](ONEPAGER_RU.md) · [Ванпейджер EN в Markdown](ONEPAGER_EN.md).
- [Key art](public/media/key-art.webp) · [Главная капсула 1232×706](public/media/steam-main-capsule.jpg).
- Скриншоты: [главное меню](public/media/screenshots/01-title.png), [первая смена](public/media/screenshots/02-first-shift.png), [радиособытие](public/media/screenshots/03-crisis.png), [прогноз перегрузки](public/media/screenshots/04-forecast.png), [выбор улучшения](public/media/screenshots/05-upgrade.png), [мобильный вид](public/media/screenshots/06-mobile.png).
- Демонстрационный ролик не записан; монтажный план ниже.

### Монтажный план, 50 секунд

| Секунды | Кадр | Надпись или действие |
|---|---|---|
| 0–5 | Название и город, затем реальный диспетчерский экран | «Помощь через 72 часа» |
| 5–14 | Выбор линии и просмотр её нагрузки | «Один кабель на пределе» |
| 14–25 | Переключение кабеля, прогноз до и после | «Решите, кто получит питание» |
| 25–36 | Радиозапрос, выбор, подтверждение хода | «Три часа на одно решение» |
| 36–45 | Другая карта и новая угроза, аккумулятор или ремонт | «Каждая смена меняет сеть» |
| 45–50 | Название и призыв запустить игру | «BLACKOUT 72 · Играть в браузере» |

## Проверка публикации

1 декабря 2026 года публичная сборка открыта в чистом профиле браузера: главное меню, кампания и режим «Новый кризис» запускаются, ошибок в консоли нет. Проверены ответы сервера:

| Страница | Код |
|---|---:|
| https://columbiec.github.io/blackout72/ | 200 |
| https://columbiec.github.io/blackout72/onepager.html | 200 |
| https://columbiec.github.io/blackout72/onepager-en.html | 200 |
| https://github.com/Columbiec/blackout72 | публичный репозиторий |

Cloudflare Pages не опубликован: текущий OAuth-токен Wrangler не содержит права `pages:write`. Это необязательное зеркало; для него нужен повторный вход владельца в Cloudflare.
