# BLACKOUT 72 · Последний свет

Пошаговая стратегия о диспетчерской, которая восстанавливает городскую энергосеть после геомагнитной бури. Один ход — три часа. До прибытия помощи — 24 хода.

## Запуск

Установите Node.js 24 LTS и выполните команды в каталоге проекта.

```sh
npm ci
npm run dev
```

`npm run build` создаёт статическую сборку в `dist/`. `npm run preview` запускает локальный предпросмотр. Состояние хранится в браузере. В настройках можно экспортировать сохранение.

## Управление

Нажмите на объект или линию на карте. Выберите действие в панели оборудования. Перед фиксацией смены сверяйтесь с прогнозом: проверьте питание больницы, загрузку кабелей и отметки аварий. В последнюю смену одновременно запитайте больницу, насосную и станцию связи. Профиль, настройки и сохранение привязаны к браузеру.

## Проверки

```sh
npm run lint
npm test
npm run build
npx playwright install chromium firefox webkit
npm run test:e2e
npm run balance -- 6
```

Параметр `?dev=1` включает инструменты для проверки карты. В [TEST_REPORT.md](TEST_REPORT.md) приведены фактически выполненные проверки. [BALANCE.md](BALANCE.md) описывает стратегии и симуляции.

## Публикация

- GitHub Pages. Публичная сборка: https://columbiec.github.io/blackout72/. Workflow `.github/workflows/pages.yml` собирает и публикует `dist/` из `main`.
- Cloudflare Pages. Необязательное зеркало. Требуется повторный `npx wrangler login` с правом `pages:write`; после этого: `npx wrangler pages deploy dist --project-name blackout72`.
- Игра находится в корне сайта, ванпейджер доступен по пути `onepager.html`. После публикации откройте обе страницы в приватном окне и запустите смену.

## Материалы

- [Игровые правила](GAME_DESIGN.md) и [контент](CONTENT.md)
- [Архитектура](ARCHITECTURE.md) и [решения](DECISIONS.md)
- [Рынок Steam](COMMERCIAL_ANALYSIS.md) и [шестимесячный план](DEVELOPMENT_PLAN.md)
- [Материалы для GamesUp42](SUBMISSION.md), [использование AI](AI_USAGE.md), [происхождение ассетов](ASSET_LICENSES.md)
- [Баланс](BALANCE.md), [отчёт о проверках](TEST_REPORT.md), [плейтест](PLAYTEST_REPORT.md), [история изменений](CHANGELOG.md)
- [Скриншоты](public/media/screenshots/), [key art](public/media/key-art.webp), [капсула Steam](public/media/steam-main-capsule.jpg)

## Публичная проверка

1 декабря 2026 года сборка проверена по адресу https://columbiec.github.io/blackout72/ в чистом профиле браузера. Кампания и режим «Новый кризис» запускаются, ошибок в консоли нет. Cloudflare-зеркало не опубликовано: токену Wrangler не хватает права `pages:write`, нужен повторный вход владельца.
