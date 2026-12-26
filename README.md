# Google Account Manager

A local-first macOS app for organizing accounts you legitimately own.

## Privacy model

- Account metadata is stored locally in an SQLite database under the user's Application Support directory.
- Passwords, when the user chooses to save them, are stored in macOS Keychain. They are never written to the database or source repository.
- No account records, passwords, authentication codes, tokens, or backups are uploaded to GitHub.
- The app works offline for viewing and managing locally stored account records.
- Signup assistance only opens the official Google signup page. The user completes signup and authentication manually.
- One-time verification codes are not collected or stored.

## Features planned

- Add, edit, search, and delete account records.
- Optional password storage using Keychain.
- Local export/import backup.
- Open official Google account and signup pages.
- Offline-first account list.

## Build and install

Requires macOS 14 or later and Xcode Command Line Tools (Swift).

For the first installation, run this once in Terminal:

```sh
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/kyongtai/google-account-manager/main/scripts/first_install.sh)"
```

The app is installed at `/Applications/Google Account Manager.app`. After installation, use the **업데이트** button in the app. It fetches the latest `main` branch, rebuilds locally, replaces the installed app, and launches it again. Update logs are saved to `~/Library/Logs/GoogleAccountManager-update.log`.

## Data locations

The app stores its database in:
`~/Library/Application Support/GoogleAccountManager/accounts.sqlite`

Keychain entries use the service name:
`com.kyongtai.GoogleAccountManager`

Backups are created only when the user explicitly exports them.
