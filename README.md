<div align="center">

<img src="photo.jpg" alt="NotCode — IDE с ИИ для Android и Windows" width="100%">

# NotCode

**Единая экосистема разработки с ИИ для Android и Windows**  
Локальный код под вашим контролем · Ubuntu PRoot · 500+ офлайн GGUF · Облачные API (BYOK) · Студия видео

[![Android](https://img.shields.io/badge/Android-v1.2.9%2B-22c55e?style=flat-square&logo=android&logoColor=white)](https://github.com/notcodeapp/app/releases)
[![Desktop](https://img.shields.io/badge/Windows-v0.3.11%2B-007acc?style=flat-square&logo=windows&logoColor=white)](https://notcodeapp.github.io/app/download.html)
[![Studio](https://img.shields.io/badge/NotCode%20Studio-до%2012%20дек-8b5cf6?style=flat-square)](https://notcodeapp.github.io/app/)
[![Telegram](https://img.shields.io/badge/Telegram-@NotCodeAI-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/NotCodeAI)
[![YouTube](https://img.shields.io/badge/YouTube-@notcodeapp-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@notcodeapp)
[![Boosty](https://img.shields.io/badge/Boosty-Поддержать-F15F2C?style=flat-square)](https://boosty.to/notcode)

[Сайт](https://notcodeapp.github.io/app/) · [Скачать](https://notcodeapp.github.io/app/download.html) · [GitHub Releases](https://github.com/notcodeapp/app/releases) · [Аккаунт и 2FA](https://notcodeapp.github.io/app/account.html)

</div>

---

## Состав экосистемы

| Продукт | Платформа | Статус | Что внутри |
|---|---|---|---|
| **NotCode** | Android 12+ | Выпущен (`v1.2.9`+) | Мобильная IDE, ИИ-агент, 3 дизайна интерфейса, Ubuntu 24.04 PRoot + `llama-server`, Git, SSH, превью |
| **NotCode Desktop** | Windows 10/11 | Выпущен (`v0.3.11`+) | Нативная IDE (Tauri 2 + React + Rust): Monaco, PTY, адаптеры CLI, Cloud MCP, Vault, связка с телефоном |
| **NotCode Studio** | Android / Планшеты | Перенесён до **12 декабря** | ИИ-студия фото, 2D и 3D-видео до 120 FPS на GPU `MediaCodec`, автопроверка кадров, MCP Telegram/YouTube |
| **NotRB Studio** | Android | Аддон-модуль | Среда 3D/Luau и инструменты сборки сценариев под Roblox Studio |

---

## Три переключаемых дизайна интерфейса

Переключайте полную компоновку экрана, навигацию и оформление чата без перезапуска проекта — **NotCode**, **OpenCode Mobile** и **Google Antigravity** (светлая и тёмная тема):

| NotCode | OpenCode Mobile | Google Antigravity |
|---|---|---|
| Фирменный Material 3 + Material You | Высококонтрастный OLED Dark / Paper Light | Плоский поток **Cascade** без нижнего бара |
| 6 вкладок + быстрое переключение редактора и чата | 4 нижние вкладки (`Сессии · Код · Подкл. · Настройки`), группировка и `+` FAB | Выдвижная шторка Obsidian (`Workspaces`, `Conversations`, инструменты) |
| Карточки плана, очереди и действий скругления `18dp` | Блок размышлений (`Thinking`), фиолетовый акцент `#8B5CF6`, тул-карточки `8dp` с `$ command` | Строки `Thought`, прогресс `Cascade Plan`, 2-слойный Onyx composer с `@` и `/` |

---

## Ключевые возможности

| Область | Возможности |
|---|---|
| **Проекты и редакторы** | Любая папка телефона через SAF с 3-сторонней синхронизацией, SSH/SFTP, Monaco Editor на ПК и split-режим, diff-подсветка, откат и HEX-просмотр |
| **ИИ-агент и база знаний** | Чтение и точечные правки файлов, Ubuntu/PowerShell/CMD-терминал, веб-поиск, встроенная документация по языкам и кодам (`read_docs`), насыщенный Markdown (блоки кода, таблицы, LaTeX-формулы) |
| **Локальные и облачные модели** | **500+** квантованных моделей GGUF офлайн (`llama.cpp`) + OpenAI-compatible API, OpenRouter, Ollama, CLI-адаптеры на ПК |
| **Аккаунт, 2FA и Vault** | Вход через GitHub, Google или Email-код; 2FA (TOTP + Email OTP + резервные коды); зашифрованная синхронизация профилей и чатов |
| **Cloud MCP** | Встроенные серверы **Telegram** (`@notstudioappbot`) и **YouTube** в Desktop и NotCode Studio |

---

## Приватность и безопасность

- Секреты (API-ключи и OAuth-токены) шифруются в **Android Keystore** / **Windows Credential Manager** и никогда не попадают в контекст модели.
- Каждая запись файла (с diff) и команда в терминале требуют вашего подтверждения; доверие включается только на выбранную папку.
- Нулевая скрытая телеметрия: запросы уходят исключительно выбранному вами провайдеру.

---

<details>
<summary><b>Структура открытой Android-части и лицензия</b></summary>

```text
app/                    # Compose UI, агент, SAF, runtime, превью, синхронизация
terminal-emulator/      # Эмулятор терминала (Termux, Apache-2.0)
terminal-view/          # Отрисовка терминала (Termux, Apache-2.0)
```

Открытые компоненты терминала основаны на **Termux** и сохраняют лицензию **Apache-2.0** (см. `UPSTREAM.txt` и `LICENSE.txt` внутри модулей).

</details>
