<div align="center">

<img src="docs/images/logo.png" alt="Disco Launcher" width="96">

# Disco Launcher

A fast and simple Minecraft launcher, built on X Minecraft Launcher (XMCL).

Version 0.1.0

[![Version](https://img.shields.io/badge/version-0.1.0-71717a?style=flat-square)](https://github.com/Discoheadmc/Disco-Launcher/releases)
[![License](https://img.shields.io/badge/license-MIT-71717a?style=flat-square)](LICENSE)
[![Discord](https://img.shields.io/badge/Discord-join-71717a?style=flat-square)](https://discord.gg/xU9rNDxNQf)

</div>

English | [Türkçe](README.tr.md)

**Quick links:** [Download](#installation), [Features](#features), [Installation](#installation), [FAQ](#frequently-asked-questions), [Contributing](#contributing), [License](#license)

## Contents

- [Screenshots](#screenshots)
- [Features](#features)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Installation](#installation)
- [Building from source](#building-from-source)
- [Frequently asked questions](#frequently-asked-questions)
- [Contributing](#contributing)
- [Legal](#legal)
- [License](#license)
- [Special Thanks](#special-thanks)
- [Third-party components](#third-party-components)

## Screenshots

The first run opens a four step setup wizard: language, appearance, data directory and game account.

![Setup wizard: language step](docs/images/setup-wizard.png)

You can finish the wizard without adding an account and add one later.

<table>
 <tr>
    <td><img src="docs/images/home.png" alt="Home screen"></td>
    <td><img src="docs/images/add-account.png" alt="Add account dialog"></td>
 </tr>
 <tr>
    <td>Home screen with the instance list and the selected game.</td>
    <td>Add account: Microsoft, Ely.by or an offline account.</td>
 </tr>
</table>

<table>
 <tr>
    <td><img src="docs/images/store.png" alt="Store"></td>
    <td><img src="docs/images/store-texture-install.png" alt="Install dialog"></td>
 </tr>
 <tr>
    <td>The store: Modrinth, CurseForge and FTB in one grid.</td>
    <td>Pick the instance the content is installed into.</td>
 </tr>
</table>

<table>
 <tr>
    <td><img src="docs/images/servers.png" alt="Server list"></td>
    <td><img src="docs/images/appearance.png" alt="Appearance settings"></td>
 </tr>
 <tr>
    <td>Server list with live player counts and ping.</td>
    <td>Appearance settings: theme, surface colors and video background.</td>
 </tr>
</table>

## Features

### Accounts
- Microsoft account sign-in, Ely.by sign-in and offline accounts.
- Ely.by accounts work with a username or an email address.
- Local skin upload, a skin library and per-account skin selection.
- A custom cape stored on your machine. Fabric instances can opt in during creation so the cape also shows in your own game.

### Games
- Instance management: create, copy, delete, export and launch instances.
- Mod loader support: Fabric, Forge, NeoForge and Quilt.
- Playtime stats: recent play, total playtime and last played.
- Minecraft Settings editor: edit options.txt and save, apply or remove favorite setting sets.
- Server list per instance, read from servers.dat, with live player counts and ping.
- Dedicated GPU memory assignment, native library replacement and per-instance Java pinning.

### Store
- Modrinth, CurseForge and FTB stores in one place.
- Browse and install mods, mod packs and texture packs.
- Choose the target instance while installing.
- Search filters by category, game version and mod loader.

### Customization
- Inventory Theme (Beta) and New Home Screen (Beta), both switched on by Beta Mode.
- Theme and surface colors, including the launch button color.
- Video or image background, with a sound level control for video.
- Discord Rich Presence.
- Layout choices: sidebar position and show only pinned instances.

### Experience
- Four step setup wizard on first run.
- Command palette for every launcher action.
- Number keys pick an instance when Minecraft keys are on.
- Telemetry is disabled by default and there is no auto-update.
- Free the launcher window while a game runs: it closes completely and reopens when the game ends, while downloads and Discord status keep running.

## Keyboard shortcuts

| Shortcut | Action |
| --- | --- |
| Ctrl+Shift+C | Open the command palette |
| 1-9 | Select a hotbar slot (Inventory Theme) |
| Enter | Turn Minecraft keys on |
| Esc | Close the open menu or turn Minecraft keys off |

## Installation

Download the installer for your system from the Releases page:
<https://github.com/Discoheadmc/Disco-Launcher/releases>

For Windows the file is named `DiscoLauncher-Setup-0.1.0.exe`. A `.sha256` sidecar file is published next to it, so you can verify the download before running it.

> Windows shows a SmartScreen warning ("Windows protected your PC" / "Unknown publisher") because this installer is unsigned and the file is new, so it has no download reputation yet. This is expected and does not mean the file is harmful. Click `More info`, then `Run anyway`. In Edge/Chrome choose `Keep` / `Keep anyway` on the download bar if the download is blocked.
>
> Verify the download first (PowerShell):
>
> ```powershell
> (Get-FileHash .\DiscoLauncher-Setup-0.1.0.exe -Algorithm SHA256).Hash -eq (Get-Content -Raw .\DiscoLauncher-Setup-0.1.0.exe.sha256).Split()[0]
> ```
>
> This must print `True`. If SmartScreen keeps flagging the file after you verified the hash, you can report it to Microsoft as a false positive at <https://aka.ms/wdsu> so its reputation builds faster.

Supported platforms:
- Windows (NSIS installer, x64)
- macOS (dmg, arm64 and x64)
- Linux (deb, rpm, AppImage, tar.xz, pacman, x64 and arm64)

## Building from source

Prerequisites:
- Node.js 22.16 or newer
- pnpm 11 (this repo pins pnpm@11.10.0)

Install dependencies and start the development app:

```bash
pnpm install
pnpm dev:main
```

Build the packaged app:

```bash
pnpm build:renderer
pnpm build
```

Run the tests and the type checks:

```bash
pnpm test
pnpm check
pnpm lint
```

## Frequently asked questions

<details>
<summary>Which accounts can I sign in with?</summary>

Microsoft, Ely.by and offline accounts. Microsoft is required for official servers, Realms and skin uploads. Ely.by is a third-party skin and auth service. Offline accounts work in singleplayer, on LAN and on servers that run with online mode off.
</details>

<details>
<summary>Do offline accounts work on every server?</summary>

No. Offline accounts cannot join servers that run with online mode enabled, including Realms and official multiplayer. They are meant for singleplayer, LAN and offline-mode servers.
</details>

<details>
<summary>Why is the game folder called .minecraftx instead of .minecraft?</summary>

The launcher keeps its own game directory named .minecraftx in your home folder. Your existing .minecraft folder is left untouched, so both launchers can be installed side by side.
</details>

<details>
<summary>How do I get a CurseForge API key?</summary>

CurseForge content needs your own key. Create one for free at the CurseForge developer console (console.curseforge.com), then paste it under Global Setting, Network Settings, API Keys. The key is stored only on this machine.
</details>

<details>
<summary>Does a video background use a lot of memory?</summary>

A video background uses RAM while it plays, so a short 720p clip is recommended. The video is fully unloaded, not just paused, whenever the launcher is not visible: minimized, hidden, unfocused, or while a game runs. It reloads when you come back.
</details>

<details>
<summary>How do I turn on the Inventory Theme and the New Home Screen?</summary>

Both are beta layout features. Turn on Beta Mode under Global Setting, General. Turning Beta Mode off returns the classic layout.
</details>

<details>
<summary>How does Ely.by sign-in work?</summary>

Pick the Ely.by card and sign in with your Ely.by username or email address. If the account has two-factor authentication, append the current code to the password as `password:code`. The game gets the bare `ely.by` authlib-injector alias, so Ely.by skins and capes load in game.
</details>

## Contributing

Report bugs and request features on the GitHub issue tracker:
<https://github.com/Discoheadmc/Disco-Launcher/issues>

A bug report is most useful with the launcher version, your operating system and the latest launcher log attached. Pull requests are welcome: keep them focused, run `pnpm check`, `pnpm lint` and `pnpm test` before opening one, and follow the existing code style.

## Legal

Disco Launcher is not affiliated with Mojang Studios or Microsoft. Minecraft is a trademark of Mojang Studios.

## License

Disco Launcher is released under the MIT License. See [LICENSE](LICENSE).

Copyright (c) 2023 ci010 (cijhn@hotmail.com)

XMCL is MIT licensed; the original copyright notice is preserved in the LICENSE file.

Disco Launcher is maintained by [Discoheadmc](https://github.com/Discoheadmc).

## Special Thanks

Disco Launcher is built on X Minecraft Launcher (XMCL) by [Voxelum](https://github.com/Voxelum/x-minecraft-launcher), which provides the instance management and the download core used by this project. Sincere thanks to ci010 and all XMCL contributors for the launcher this project started from.

## Third-party components

- Vue 3 and Vuetify (MIT)
- Electron (MIT)
- skinview3d (MIT), which renders the 3D skin preview and bundles the Minecraft-style pixel font
- Material Symbols icons (Apache License 2.0)
- Modrinth, CurseForge and FTB APIs, used under their own terms