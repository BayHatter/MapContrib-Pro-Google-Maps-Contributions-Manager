# MapContrib Pro – Google Maps Contributions Manager

**Author:** Bayhatter  
**Version:** 1.0.0  
**Browsers:** Chrome, Microsoft Edge, Firefox  
**Repository:** `BayHatter/MapContrib-Pro`

Organize, search, analyze and back up your own Google Maps contributions. The extension is designed to work locally in your browser without an account, API key or backend.

![MapContrib Pro project preview](assets/project-preview.png)

## Features

- Organize and search your Google Maps contribution records.
- Review contribution categories and activity.
- Add organization tools such as notes and tags.
- Analyze contribution data.
- Back up and export locally stored data.
- Keep data in the browser profile.

See the browser-specific source folders for the exact implementation and manifest:

| Browser | Source folder | Manifest |
|---|---|---|
| Chrome | [`chrome/`](chrome/) | `chrome/manifest.json` |
| Edge | [`edge/`](edge/) | `edge/manifest.json` |
| Firefox | [`firefox/`](firefox/) | `firefox/manifest.json` |

## Which folder should I use?

Use the folder for the browser you are building or testing for. The Chrome and Edge packages share the same application files, with a small manifest difference. Firefox has its own manifest configuration. Keeping all three in one repository makes it easier to maintain one project and track browser-specific differences.

## Install locally for testing

1. Download or clone this repository.
2. Open your browser's extension management page.
3. Enable developer mode.
4. Choose **Load unpacked** (or the equivalent option).
5. Select the relevant folder: `chrome`, `edge`, or `firefox`.

For Firefox, use the temporary add-on loading option in `about:debugging` for local testing. Store submission packaging may have additional requirements.

## Build a store package

Create a ZIP from the *contents* of the relevant browser folder, keeping `manifest.json` at the ZIP root. Do not ZIP the outer `chrome`, `edge`, or `firefox` folder itself.

## Privacy

The supplied extension privacy document states that contribution records, notes, tags, settings and backups are stored locally in the browser profile, and that the extension does not send this data to a server or use analytics, tracking, advertising or remote code. Review [`PRIVACY.md`](PRIVACY.md) and each browser folder's privacy document before publishing.

## Support this free project

MapContrib Pro is shared as a free project. I am a solo developer maintaining browser extensions and building free tools for the community. If you find this project useful, please consider supporting its continued development.

- [Support Bayhatter on Patreon](https://www.patreon.com/BayHatter/membership)
- [Visit Bayhatter](https://bayhatter.github.io)

## Contributing

Bug reports, compatibility feedback, documentation improvements and code contributions are welcome. Please read [`CONTRIBUTING.md`](CONTRIBUTING.md) before opening a pull request.

## Author

**Bayhatter**  
[bayhatter.github.io](https://bayhatter.github.io)

## License

A license file has not been added because the project owner's intended reuse terms have not yet been specified. Publicly visible source code is not automatically open source and does not automatically grant permission to copy, modify, redistribute or sell it. Add the license you choose before describing this repository as open source.
