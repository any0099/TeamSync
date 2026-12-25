# TeamSync · Макет и схема компонентов

## Как открыть макет на сайте Figma

1. [Скачайте TeamSync.fig](https://github.com/any0099/TeamSync/raw/refs/heads/main/design/TeamSync.fig).
2. На главной странице [Figma](https://www.figma.com/files/) выберите Drafts → Import и укажите скачанный файл.
3. Откройте макет, выделите фрейм «01  Обзор» и нажмите ▶ справа вверху. Попробуйте открыть «Проекты» → TeamSync → «Новая задача».

Если импорт не проходит, [скачайте страницу копирования](https://github.com/any0099/TeamSync/raw/refs/heads/main/design/Copy-to-Figma.html), откройте её в Chrome и нажмите «Скопировать экраны для Figma». В веб-редакторе Figma щёлкните на пустом холсте Design, нажмите Ctrl + V и затем Shift + 1.

Файл и данные для вставки подготовлены через OpenPencil. При повторном чтении проверены 14 фреймов и 166 переходов. Импорт в редактор Figma и воспроизведение переходов требуют проверки. В legacy лежит ранняя статическая версия.

[Автономная демонстрация и плагин для настольной Figma](https://github.com/any0099/TeamSync/raw/refs/heads/main/design/TeamSync-Present.zip) · [Инструкция](prototype/README.md)

## Карта экранов приложения

Таблица описывает рабочее приложение. В прототипе доступны [основные сценарии](prototype/README.md#сценарии-показа).

| № | Экран | Основной переход |
| --- | --- | --- |
| 01 | Обзор | Карточка проекта → доска |
| 02 | Проекты | Новый проект → доска |
| 03 | Доска | Новая задача → форма |
| 04 | Новая задача | Создание → колонка «В планах» |
| 05 | Проверка результата | Принять → «Готово», вернуть → «В работе» |
| 06 | Участники | Профиль → редактирование роли |
| 07 | Мои задачи | Строка задачи → карточка |
| 08 | Вклад участников | Расчёт долей → печатный отчёт |
| 09 | Учебные задания | Первая сдача или исправленная версия |
| 10 | Кабинет преподавателя | Дисциплины → работы команд |
| 11 | Проверка задания | Оценка или возврат на доработку |
| 12 | Поиск команды | Объявление → отклик |
| 13 | GitHub | Репозиторий → коммиты, PR и ревью |
| 14 | Обзор на телефоне | Кнопка меню → навигация |

Прототип содержит 14 экранов и 166 зон перехода. Для изменения данных используйте TeamSync.html. Основной шрифт Inter. Цвет действия #574CDA, фон #F7F8FC, основной текст #191E34. Карточки используют радиус 16 px и рамку #E6E8F1. На узком экране боковая панель сворачивается, колонки доски располагаются друг под другом.

## Компоненты React

```text
App
└── Workspace (teams, update)
    ├── Обзор · Overview (team, user, go, show)
    │   ├── Projects (team, go, show, preview)
    │   │   └── ProjectCard × N (project, tasks, open)
    │   ├── TaskRows (tasks, team, show)
    │   └── Лента → Avatar (user)
    ├── Board (project, team, go, show, move)
    │   └── Колонки × 4 → карточки → Due, Avatar
    ├── MyTasks (team, user, show) → TaskRows
    ├── Участники → Avatar
    ├── Файлы → Attachment (item)
    ├── Classroom (school, teams, teacher, saveSchool)
    │   ├── CourseForm, JobForm
    │   └── Submission → Attachment
    ├── Contribution → ProjectPicker, Report, ImageFile
    ├── GitPanel → ProjectPicker, Connection
    ├── Recruit → Modal
    ├── Modal (title, close, children)
    │   ├── ProjectForm → ColorPicker
    │   ├── PersonForm / TaskForm / FileForm
    │   └── TaskDetails → Badge, Avatar, Attachment
    └── HomePage · Часть А
        ├── TaskList (tasks) → TaskCard × N
        └── DoneCounter (tasks, onComplete)
```


## Файлы проекта

Главный компонент App выбирает LocalApp или Shared в зависимости от запуска. В локальном режиме LocalApp читает и сохраняет состояние через lib/storage.js. В общем режиме Shared получает данные от classroom.mjs, преподавателю показывает Classroom, а студентам — Workspace. Режимы используют одни и те же компоненты.

- pages/Overview.jsx, Board.jsx и HomePage.jsx — командные экраны и образец из части А.
- pages/Classroom.jsx, Recruit.jsx, GitPanel.jsx и Contribution.jsx — задания, набор, активность и отчёты.
- components/Forms.jsx и Kit.jsx — переиспользуемые формы, карточки и элементы интерфейса.
- data/team.js и mock.js — начальные объекты.
- lib/education.js и github.js — распределение баллов, история сдач и чтение открытой активности.
- tests/education.test.js — проверки расчётов, смены статусов и формата данных.
