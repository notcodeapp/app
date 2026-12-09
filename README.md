<img src="photo.jpg" alt="NotCode" width="100%">

# NotCode

Единая экосистема разработки с ИИ для **Android** и **Windows**: локальный код под вашим контролем, встроенная Linux-среда, офлайн-модели GGUF, облачные API с вашими ключами и студия визуального контента.

- **Сайт:** [notcodeapp.github.io/app](https://notcodeapp.github.io/app/) · **Релизы:** [GitHub Releases](https://github.com/notcodeapp/app/releases)
- **Сообщество:** [Telegram @NotCodeAI](https://t.me/NotCodeAI) · [YouTube @notcodeapp](https://youtube.com/@notcodeapp) · [Boosty](https://boosty.to/notcode)

## Состав экосистемы

| Продукт | Платформа | Статус | Что внутри |
|---|---|---|---|
| **NotCode** | Android 12+ | Выпущен (`v1.2.9`+) | Мобильная IDE, AI-агент, 3 стиля интерфейса, Ubuntu 24.04 + `llama-server`, Git, SSH, превью |
| **NotCode Desktop** | Windows 10/11 | Выпущен (`v0.3.11`+) | Нативная IDE (Tauri 2 + React + Rust): Monaco, PTY, MCP, Vault, связка с телефоном |
| **NotCode Studio** | Android / Планшеты | Перенесён до **12 декабря** | ИИ-студия фото, 2D- и 3D-видео до 120 FPS на GPU `MediaCodec` + MCP Telegram/YouTube |
| **NotRB Studio** | Android | Аддон-модуль | Среда 3D/Luau и инструменты разработки под Roblox Studio |

## Ключевые возможности

| Область | Возможности |
|---|---|
| **Дизайны интерфейса** | Переключение полной компоновки интерфейса: фирменный **NotCode**, **OpenCode Mobile** (вкладки сессий, тулбар модели, 12dp карточки) и **Google Antigravity** (без нижнего бара, плоский поток Cascade, парящий Onyx composer) |
| **Проекты и редакторы** | Любая папка на телефоне через SAF с 3-сторонней синхронизацией, режим SSH/SFTP, split-редактор и Monaco Editor на ПК, подсветка diff, откат и HEX-просмотр |
| **ИИ-агент и форматы** | Чтение и правка файлов, терминальные команды (Ubuntu / PowerShell / CMD), веб-поиск, встроенный справочник по языкам и кодам (`read_docs`), улучшенное форматирование Markdown |
| **Локальные и облачные модели** | 500+ квантованных моделей GGUF офлайн через `llama.cpp` + OpenAI-compatible API, OpenRouter, Ollama, адаптеры CLI (OpenCode Zen, Codex, Claude Code) на ПК |
| **Аккаунт, 2FA и синхронизация** | Вход через GitHub, Google или Email-код; двухфакторная защита (TOTP-приложение + Email-коды + резервные коды); Vault-синхронизация провайдеров и чатов |
| **Cloud MCP** | Интеграция с **Telegram** (`@notstudioappbot`) и **YouTube** в Desktop и NotCode Studio |

## Приватность и безопасность

- API-ключи провайдеров и токены шифруются через **Android Keystore** / **Windows Credential Manager**, не передаются в контекст модели и недоступны инструментам агента.
- Агент запрашивает явное подтверждение перед записью файлов (с diff) и выполнением команд; доверие включается только для выбранного проекта.
- Никакой скрытой телеметрии: запросы уходят только выбранному вами провайдеру.

## Модули (для открытой Android-части)

```text
app/                    # Compose UI (3 оболочки дизайна), агент, SAF, runtime, 2FA, MCP
notrb-studio/           # Модуль NotRB Studio (3D и Luau)
terminal-emulator/      # Эмулятор терминала (Termux, Apache-2.0)
terminal-view/          # Отрисовка терминала (Termux, Apache-2.0)
```

## Лицензия

Открытые компоненты (`terminal-emulator` и `terminal-view`) основаны на Termux и сохраняют лицензию Apache-2.0 (см. `UPSTREAM.txt` и `LICENSE.txt` внутри модулей).
