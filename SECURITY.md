# Security Policy

**Project:** SimRail Rich-Presence (Windows 11 desktop app & companion website)  
**Version covered:** 0.0.1 and later  
**Last updated:** 2026-12-31  
**Maintainer:** [DeadsLights](https://discord.com/users/843009938661048331)

## Supported versions

Only the latest published release receives security fixes. Older version are upgraded automatically: on launch, the app checks https://simrail-rp.wispbyte.org/version.json and blocks outdated versions with a prompt to download the newest build from `https://simrail-rp.vercel.app/`.

| Version | Supported |
| ------- | --------- |
| 0.0.2   | <- Global release version, WIP |
| 0.0.1   | ✅ Current |
| < 0.0.1 | ❌ Does not exist :D |

## Reporting a vulnerability

Please **do not** make a GitHub issue or post exploit details in a public/private discussion for **security** problems.

Report privately instead:

1. Contact **DeadsLights** on Discord: https://discord.com/users/843009938661048331 (send a private message mentioning that it's about a security issue.)
2. Include:
   - Affected version (from the app's `package.json` / release number) and Windows version;
   - A clear description of the issue and its potential impact;
   - Steps to reproduce, proof-of-concept or logs if available;
   - Whether you believe the issue is already known or publicly disclosed.
3. You will receive an acknowledgement within **`72` hours** and an update on the fix timeline once sorted.
*See it, say it, sorted.*

Please allow reasonable time for a fix before any public disclosure. We will put credits from the reporter(s) in the release notes if they wish.

## Threat model & data handled by the app

SimRail Rich-Presence is a local companion that displays your SimRail role on Discord. It is designed to need **no credentials and no elevated privileges**:

- **Steam identity:** reads only the active local Steam account ID from the Windows registry (`HKCU\Software\Valve\Steam\ActiveProcess\ActiveUser`) and converts it to a public SteamID64 (cached 5 minutes). In CLI mode it can also accept an explicit SteamID64 or Steam profile URL.
- **SimRail data:** performs read-only GET requests to public endpoints on `https://panel.simrail.eu:8084/` (`servers-open`, `stations-open`, `trains-open`) to match that SteamID64 against open dispatcher posts and trains.
- **Discord:** uses `@xhayper/discord-rpc` with the project's own Discord application ID to set/clear Rich Presence. It does not read messages, friends lists, tokens or any Discord account data.
- **Local storage:** only `settings.json` in the OS user-data folder (language and sound-effects preference).
- **Network:** startup version check (`https://simrail-rp.wispbyte.org/version.json`) and the Rich Presence button linking to `https://simrail-rp.wispbyte.org/`. No telemetry, analytics or tracking.

The app does **not** store passwords, session cookies, Steam/Discord tokens, or game files, and does **not** inject code into SimRail or Discord.

## Known boundaries & best practices

- Download builds only from the [official site](https://simrail-rp.vercel.app/) or this repository. **Never run a `.exe` received from another source.**
- The portable build is **unsigned** (no code-signing certificate configured), so Windows SmartScreen will most likely show a warning on first launch. Verify the source and check with the maintainer before bypassing it.
- The app relies on trusted HTTPS endpoints (`panel.simrail.eu:8084`, `steamcommunity.com`, `simrail-rp.wispbyte.org`). If you suspect DNS hijacking or a compromised endpoint, report it immediately.
- Vulnerability reports concerning third-party services (SimRail, Steam, Discord) should be sent to those providers directly.

## Disclosure & fixes

Confirmed vulnerabilities will be fixed in a new release, published together with a changelog and an updated `version.json` so all users are prompted to upgrade. Critical issues will be coordinated with the reporter before public disclosure.

> [!IMPORTANT]
> **Independent project notice**
>
> ***SimRail Rich-Presence is an independent community project and is not affiliated with, endorsed by, or sponsored by SimRail S.A., Koleje Mazowieckie, PKP, or Discord. All third-party names and trademarks belong to their respective owners.***
