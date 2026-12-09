<div align="center">

<img src="https://notcodeapp.github.io/app/photo.jpg" alt="NotCode — мобильная IDE с ИИ и экосистема" width="100%">

# NotCode

**Мобильная IDE с ИИ-агентом для Android (`com.notcode.mobile`, Kotlin + Jetpack Compose)**  
Проект открывается через SAF прямо у вас на устройстве · Встроенный Ubuntu PRoot · Локальные GGUF и любые API (BYOK)

[![Android](https://img.shields.io/badge/Android-v1.2.9-22c55e?style=flat-square&logo=android&logoColor=white)](https://github.com/notcodeapp/app/releases)
[![Desktop](https://img.shields.io/badge/NotCode%20Desktop-v0.3.11-007acc?style=flat-square&logo=windows&logoColor=white)](https://notcodeapp.github.io/app/download.html)
[![Studio](https://img.shields.io/badge/NotCode%20Studio-перенос%20до%2012%20дек-8b5cf6?style=flat-square)](https://notcodeapp.github.io/app/)
[![Telegram](https://img.shields.io/badge/Telegram-@NotCodeAI-26A5E4?style=flat-square&logo=telegram&logoColor=white)](https://t.me/NotCodeAI)
[![YouTube](https://img.shields.io/badge/YouTube-@notcodeapp-FF0000?style=flat-square&logo=youtube&logoColor=white)](https://youtube.com/@notcodeapp)
[![Boosty](https://img.shields.io/badge/Boosty-Поддержать-F15F2C?style=flat-square)](https://boosty.to/notcode)

[Сайт](https://notcodeapp.github.io/app/) · [Скачать APK / EXE](https://notcodeapp.github.io/app/download.html) · [GitHub Releases](https://github.com/notcodeapp/app/releases) · [Аккаунт](https://notcodeapp.github.io/app/account.html)

</div>

---

## Продукты экосистемы

| Продукт | Платформа | Статус | Что внутри |
|---|---|---|---|
| **NotCode** | Android 12+ | Доступен (`v1.2.9`) | Мобильная IDE, ИИ-агент, 500+ локальных GGUF (`llama-server`), Ubuntu PRoot, Git, SSH, web-превью |
| **NotCode Desktop** | Windows 10/11 | Доступен (`v0.3.11`) | Нативная IDE (Tauri 2 + React + Rust): Monaco Editor, PTY, адаптеры CLI, Cloud MCP, Vault, связка с телефоном |
| **NotCode Studio** | Android / Планшеты | Перенесён до **12 декабря** | ИИ-студия фото, 2D и 3D-видео до 120 FPS на GPU `MediaCodec`, проверка кадров, MCP Telegram/YouTube |
| **В ближайшем апдейте (`main`)** | Android & Desktop | В разработке | 3 переключаемых дизайна (**NotCode**, **OpenCode Mobile**, **Google Antigravity**), Email OTP + 2FA, расширенный MCP, модуль **NotRB Studio** |

---

## Дизайны интерфейса (в ближайшем апдейте)

| NotCode | OpenCode Mobile | Google Antigravity |
|---|---|---|
| Фирменный Material 3 + Material You | Высококонтрастный OLED Dark / Paper Light | Плоский поток **Cascade** без нижнего бара |
| Навигация по вкладкам, скруглённые `18dp` карточки и сплит-режим | 4 вкладки (`Сессии · Код · Подкл. · Настройки`), `+` FAB, жёлтый `Thinking` и тул-карточки `8dp` | Шторка Obsidian (`Workspaces`, `Conversations`), строки `Thought`, 2-слойный Onyx composer с `@` и `/` |

---

## Основные возможности

- **Проекты под вашим контролем:** доступ через SAF к любой папке устройства, внутренняя рабочая копия с 3-сторонней синхронизацией, SSH/SFTP, JGit и системный Git.
- **Локальные и облачные модели:** **500+** GGUF-моделей с подбором по ОЗУ (`llama-server` внутри Ubuntu PRoot) + любой OpenAI-compatible провайдер с вашим ключом.
- **Безопасный агент:** подтверждение на запись файлов с показом diff и на выполнение команд в терминале; секреты шифруются в Android Keystore и недоступны модели.
- **Связка Desktop ↔ Mobile:** обмен проектами и живое веб-превью с ПК по защищённому каналу (TLS-pinning + Bearer).

---

## Сборка Android из ветки `main`

Требуются **JDK 17** и **Android SDK**. Локально путь к SDK задаётся в `local.properties` (`sdk.dir=../.tools/android-sdk`), в CI — через переменные окружения.

```powershell
.\gradlew.bat :app:assembleDebug       # debug-APK (arm64-v8a, armeabi-v7a + universal)
.\gradlew.bat :app:testDebugUnitTest   # unit-тесты
.\gradlew.bat :app:lintDebug           # lint-проверка
```

Полный локальный прогон (сборка + lint + unit-тесты через изолированный JUnit раннер):

```powershell
cmd /c build-local.cmd
```

Release-сборка подписывается материалом из `../.keys/notcode-release.properties` (вне дерева исходников, не публикуется); без него собирается неподписанный release. В CI ключи передаются через секреты `NOTCODE_RELEASE_PROPERTIES` и `NOTCODE_RELEASE_KEYSTORE_B64` в `.github/workflows/android.yml`.

> `targetSdk` намеренно равен `28`: PRoot исполняет бинарники только для legacy-домена `untrusted_app_25/27`.

<details>
<summary><b>Структура ветки <code>main</code></b></summary>

```text
app/src/main/java/com/notcode/mobile/
├── agent/              # Цикл ИИ-агента, планировщик и вызовы инструментов
├── auth/, security/    # Профили провайдера, Android Keystore, границы модели
├── chat/, ui/          # Таймлайн, богатый Markdown, онбординг, редакторы и терминал
├── desktop/            # Сопряжение Desktop ↔ Mobile (TLS-pinning, Bearer, превью)
├── filesystem/, git/   # SAF, рабочая копия с sync, JGit + системный git
├── llm/, network/      # Провайдеры OpenAI-compatible, каталог GGUF, веб-инструменты
├── runtime/, terminal/ # Ubuntu PRoot и интерактивный PTY-терминал
├── ssh/, update/       # SSH/SFTP-клиент и проверка релизов GitHub
terminal-emulator/      # Эмулятор терминала (Termux, Apache-2.0)
terminal-view/          # Отрисовка терминала (Termux, Apache-2.0)
app/src/test/           # Unit-тесты
app/src/androidTest/    # Инструментальные тесты
```

</details>

---

## Границы продукта и лицензия

- Ключи разработчика и сервер-посредник не используются — провайдера и API-ключ задаёт пользователь.
- Команды выполняются только в opt-in Linux/PRoot-окружении в рабочей копии и только после подтверждения; пользовательские HTML/JS не открываются как экраны приложения.
- Модули `terminal-emulator/` и `terminal-view/` основаны на **Termux** и сохраняют лицензию **Apache-2.0** (см. `UPSTREAM.txt` и `LICENSE.txt` внутри модулей).
