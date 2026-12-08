# Succulent Collection (phone app)

![The app in use: plant list, photo grid and a plant's flowering history](docs/images/hero.jpg)

**Open the app:** https://ollybolly.github.io/Succulent-Collection-Mobile/

A phone companion to the [Cactus & Succulent Collection Tracker](https://github.com/ollybolly/Succulent-Collection-Manager) desktop app. Record plants, photos, measurements, flowering, soil mixes and seed batches in the greenhouse, and keep everything in your own Dropbox.

**New here? Read the [How to use guide](docs/HOW-TO-USE.md)**, with screenshots and step-by-step instructions.

It's a web app, so there's nothing to install from the App Store. You open a web page and add it to your home screen, and it then behaves like an ordinary app, including when you have no reception.

## What it does

- **Plants:** searchable list with photos, grouped by genus, filtered by status (active, archived, deceased, gifted). An A–Z strip down the side jumps to a genus, and going back to the list returns to the plant you last opened.
- **Plant page:** large photo, key details, a growth chart, and one history list of photos, measurements, events, flowering and soil mixes. Quick buttons for the things you record most.
- **Seed batches:** stages (sown, first germination, enclosure opened and removed), seedling counts with photos, treatments and pathogen notes, a survival chart, and "Graduate" to turn a seedling into a plant linked to its batch.
- **Collection:** a sunburst of your collection by family and genus, and a world map of where your plants come from, read from each plant's origin. Tap to zoom in, and tap a genus or a place to see its plants.
- **Photos:** every photo in one grid, plus a list of active plants that still need a photo.
- **Dropbox sync:** each person signs in to their own Dropbox. Records and photos sync between your phone and computer.
- **Import:** brings in a collection from the desktop app, so nothing needs re-entering.

<p align="center"><img src="docs/images/collection.png" alt="The Collection tab: a sunburst of families and genera, with a list of families underneath" width="300"> <img src="docs/images/map.png" alt="The Collection map zoomed to southern Africa, with one place selected" width="230"></p>

## Getting started

1. Open **https://ollybolly.github.io/Succulent-Collection-Mobile/** on your phone or computer.
2. On an iPhone, tap **Share → Add to Home Screen** in Safari, then open the app from your home screen.
3. Go to **Settings → Connect Dropbox** and allow access.

The [How to use guide](docs/HOW-TO-USE.md#2-setting-up-the-app) has the full steps, including the code you paste back in on a phone.

## Where your data lives

Your plants and photos stay on your own devices and in your own Dropbox, in a folder called **Apps → Succulent Collection**. Nothing is kept anywhere else. Each person who uses the app connects their own Dropbox, so nobody else sees your collection.

## Sharing with a friend

Send them the link above. They add it to their home screen and connect their own Dropbox.

---

## For developers

These notes are for whoever looks after a copy of the app. You don't need them to use it.

<details>
<summary><strong>Show set-up and maintenance notes</strong></summary>

### Put the app online with GitHub Pages

1. On GitHub, open this repository's **Settings → General**, scroll to **Danger Zone** and change the visibility to **Public**. GitHub Pages is free for public repositories. The repository holds only the app's code, never anyone's data.
2. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. After a minute the app is at `https://<github-username>.github.io/<repository-name>/`.

### Make a Dropbox app (about five minutes)

1. Go to <https://www.dropbox.com/developers/apps> and sign in.
2. **Create app** → **Scoped access** → **App folder** → name it, for example `Succulent Collection`.
3. On the **Permissions** tab, tick `files.content.write` and `files.content.read` (and leave `account_info.read`, which is ticked already). Click **Submit**.
4. On the **Settings** tab:
   - Under **OAuth 2 → Redirect URIs**, add the app's address exactly as the app's Settings screen shows it, including capitals and the slash at the end.
   - Under **Allow public clients (Implicit Grant & PKCE)**, choose **Allow**.
   - Copy the **App key**.
5. Paste the app key into `js/config.js` (`DROPBOX_APP_KEY = '...'`) and commit it, so everyone who opens your copy of the app can connect without extra steps. The app key is not a secret.

A new Dropbox app is in development mode, and at first only its owner can connect. To let other people connect, click **Enable additional users** on the Dropbox app's **Settings** tab. Up to 500 accounts can then connect. Once 50 have connected, Dropbox gives you two weeks to apply for production status (free) before it stops new people joining.

### Running your own copy

Anyone can fork this repository and follow the two steps above with their own GitHub account and Dropbox app.

### Data format

In each person's Dropbox app folder:

| File | Contents |
|---|---|
| `collection.json` | All records (plants, measurements, events, flowering, soil mixes, seed batches, counts, photo details) |
| `photos/<id>.jpg` | One file per photo, resized to 2000 px on the long side |
| `tables/*.csv` | Plain tables for R or Excel, written when the user taps **Save CSV tables to Dropbox** in Settings |

Each record has an `id` and an `updatedAt` time. When two devices change the same record, the more recent change is kept, and deleted records are kept as small markers so deletions sync. Records imported from the desktop app carry a `legacyId`, so a collection imported on two devices merges instead of doubling up.

### Updating the app

Change the files, then raise the version in `sw.js` (`CACHE = 'succulents-v…'`) and in `js/settings.js` (`VERSION`). The app fetches new files whenever it opens with a connection, and the version number shows in **Settings → About**.

### Files

```
index.html            page shell
css/app.css           styles (light and dark)
js/app.js             start-up and routing
js/plants.js          plant list, plant page, plant form
js/sowings.js         seed batch screens
js/gallery.js         photo grid
js/settings.js        Dropbox, import, backup
js/store.js           storage on the device (IndexedDB)
js/sync.js            Dropbox sync and CSV tables
js/dropbox.js         Dropbox sign-in (PKCE) and API calls
js/import.js          reads the desktop app's SQLite database
js/images.js          photo resizing
js/geo.js             reads a plant's origin and finds it on the map
js/collection-map.js  the Collection map
docs/diagrams/        sources for the guide's diagrams (Mermaid); redraw with mmdc into docs/images
data/geo.json         map outlines and place names from Natural Earth (public domain); rebuild with tools/make_geo.py
sw.js                 offline support
vendor/               sql.js (MIT licence), used only for the import
docs/                 how-to-use guide and its images
```

</details>

## Licence

MIT
