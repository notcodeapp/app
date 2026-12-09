# NotCode — мобильная IDE и экосистема с ИИ

Мобильная IDE для Android с ИИ-агентом (`com.notcode.mobile`, Compose UI, Kotlin) и сопутствующие продукты экосистемы **NotCode**. Проект открывается через SAF, файлы остаются на устройстве, а агент работает в рабочей копии и запрашивает подтверждение перед записью или запуском команд.

- **Сайт:** [notcodeapp.github.io/app](https://notcodeapp.github.io/app/) · **Релизы:** [GitHub Releases](https://github.com/notcodeapp/app/releases)
- **Сообщество:** [Telegram @NotCodeAI](https://t.me/NotCodeAI) · [YouTube @notcodeapp](https://youtube.com/@notcodeapp) · [Boosty](https://boosty.to/notcode)

## Продукты и ближайшие обновления

| Компонент | Платформа | Статус | Описание |
|---|---|---|---|
| **NotCode** | Android 12+ | Доступен (`v1.2.9`) | Мобильная IDE, ИИ-агент, 500+ локальных GGUF (`llama-server`), Ubuntu PRoot, Git, SSH, превью |
| **NotCode Desktop** | Windows 10/11 | Доступен (`v0.3.11`) | Нативная IDE (Tauri 2 + React + Rust): Monaco, PTY, MCP, Vault, сопряжение с телефоном |
| **NotCode Studio** | Android / Планшеты | Перенесён до **12 декабря** | ИИ-студия фото, 2D и 3D-видео на GPU `MediaCodec`, проверка кадров, MCP Telegram/YouTube |
| **В ближайшем апдейте** | Android & Desktop | В разработке | Переключаемые дизайны UI (**NotCode**, **OpenCode Mobile**, **Google Antigravity**), Email OTP + 2FA, Cloud MCP, модуль **NotRB Studio** |

## Сборка (Android)

Нужен JDK 17 и Android SDK. Локальный путь к SDK задаётся в `local.properties` (`sdk.dir=../.tools/android-sdk` в локальном checkout), в CI он поднимается через переменные окружения.

```powershell
.\gradlew.bat :app:assembleDebug      # debug-APK (splits: arm64-v8a, armeabi-v7a + universal)
.\gradlew.bat :app:testDebugUnitTest  # unit-тесты
.\gradlew.bat :app:lintDebug          # lint
```

Полный локальный прогон (сборка + lint + unit-тесты через изолированный JUnit раннер):

```powershell
cmd /c build-local.cmd
```

Release-сборка подписывается материалом из `../.keys/notcode-release.properties` (вне дерева исходников, не публикуется); без него release собирается неподписанным. В CI ключи берутся из секретов репозитория (`NOTCODE_RELEASE_PROPERTIES`, `NOTCODE_RELEASE_KEYSTORE_B64` в workflow `.github/workflows/android.yml`).

`targetSdk` намеренно равен 28: PRoot исполняет бинарники только для legacy-домена `untrusted_app_25/27`.

## Структура ветки `main`

- `app/src/main/java/com/notcode/mobile/` — приложение по слоям:
  - `agent/`, `llm/`, `network/` — цикл агента, провайдеры, 500+ GGUF-каталог, веб-инструменты;
  - `chat/`, `ui/` — чат и Compose-интерфейс, богатый Markdown, онбординг;
  - `filesystem/` — SAF и внутренняя рабочая копия с трёхсторонней синхронизацией;
  - `git/` — JGit и системный git из Ubuntu-окружения;
  - `runtime/`, `terminal/`, `ssh/` — Ubuntu PRoot и интерактивный PTY-терминал;
  - `desktop/` — сопряжение Desktop ↔ Mobile (TLS-pinning, Bearer, превью-релей);
  - `auth/`, `security/` — профили провайдера, Android Keystore, границы модели;
  - `update/` — проверка релизов GitHub и переход к установке APK.
- `terminal-emulator/`, `terminal-view/` — библиотеки терминала (на базе Termux, Apache-2.0).
- `app/src/test/` — unit-тесты; `app/src/androidTest/` — инструментальные тесты.

## Границы продукта и приватность

- Ключи разработчика и сервер-посредник не используются; профиль и API-ключ задаёт пользователь;
- Команда исполняется только в opt-in Linux/PRoot-окружении, в рабочей копии и после подтверждения;
- Запись файла показывает diff, команда — полный текст, каталог и изменения;
- Модель не видит API-ключ, настройки провайдера и не делает произвольный HTTP;
- Пользовательские HTML/JS не открываются как страницы приложения.
