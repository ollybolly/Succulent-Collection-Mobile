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
- **Photos:** every photo in one grid, plus a list of active plants that still need a photo.
- **Import:** reads the desktop app's `collection.db` and `www/photos` folder, so nothing needs re-entering.
- **Dropbox sync:** each person signs in to their own Dropbox. Records and photos sync between your phone, tablet and computer.

## Where your data lives

On each device, the app keeps a copy in the browser's storage so it works offline. In Dropbox it uses its own app folder (`Apps/<your app name>/`):

| File | Contents |
|---|---|
| `collection.json` | All records (plants, measurements, events, flowering, soil mixes, seed batches, counts) |
| `photos/<id>.jpg` | One file per photo, resized to 2000 px on the long side |
| `tables/*.csv` | Plain tables for R or Excel, written when you tap **Save CSV tables to Dropbox** in Settings |

In R, `jsonlite::fromJSON("collection.json")$records` gives you every record in one data frame, or use the CSV tables.

When two devices change the same record, the more recent change is kept. Deletions also sync.

## Set up (once)

### 1. Put the app online with GitHub Pages

1. On GitHub, open this repository's **Settings → General**, scroll to **Danger Zone** and change the visibility to **Public**. GitHub Pages is free for public repositories. The repository holds only the app's code, never your data.
2. Open **Settings → Pages**. Under **Build and deployment**, choose **Deploy from a branch**, branch `main`, folder `/ (root)`, and save.
3. After a minute the app is at `https://ollybolly.github.io/Succulent-Collection-Mobile/`.

### 2. Make a Dropbox app (about five minutes)

1. Go to <https://www.dropbox.com/developers/apps> and sign in.
2. **Create app** → **Scoped access** → **App folder** → name it, for example `Succulent Collection`.
3. On the **Permissions** tab, tick `files.content.write` and `files.content.read` (and leave `account_info.read`, which is ticked already). Click **Submit**.
4. On the **Settings** tab:
   - Under **OAuth 2 → Redirect URIs**, add the app's address exactly as Settings shows it, for example `https://ollybolly.github.io/Succulent-Collection-Mobile/`.
   - Under **Allow public clients (Implicit Grant & PKCE)**, choose **Allow**.
   - Copy the **App key**.
5. Paste the app key into `js/config.js` (`DROPBOX_APP_KEY = '...'`) and commit it, so everyone who opens your copy of the app can connect without extra steps. The app key is not a secret. For a quick trial you can paste it into the app's Settings screen instead, but then you have to enter it on each device.

A new Dropbox app is in development mode, and at first only you can connect. To let a few friends connect, click **Enable additional users** on the Dropbox app's Settings tab. To share it widely, click **Apply for production**.

### 3. Bring in your existing collection (on your computer)

1. Open the app's address in a browser on your computer.
2. **Settings → Connect Dropbox**.
3. **Settings → Import from the desktop app**: choose `collection.db`, then select all the photos in the desktop app's `www/photos` folder (or tick **Choose a whole folder instead**). Tap **Import**.
4. The app syncs to Dropbox. Your phone picks everything up when you connect it.

### 4. Add it to your iPhone

1. Open the app's address in **Safari**.
2. Tap **Share → Add to Home Screen**.
3. Open it from the home screen, go to **Settings → Connect Dropbox**, allow access, then copy the code Dropbox shows and paste it back into the app. (A home-screen app can't receive the automatic sign-in, so Dropbox gives you a code instead.)

The home-screen app keeps its own storage, separate from Safari, so connect Dropbox from the home-screen app even if you've already connected in Safari.

## Sharing with a friend

Send them the link. They add it to their home screen and connect their own Dropbox. First click **Enable additional users** in your Dropbox app's settings (see above). Their collection stays in their Dropbox and yours stays in yours. If they want to run their own copy, they can fork this repository and follow the set-up steps with their own Dropbox app.

## Updating the app

Change the files, then raise the version in `sw.js` (`CACHE = 'succulents-v…'`) and in `js/settings.js` (`VERSION`) so phones fetch the new version. The app updates the next time it is opened twice.

## Files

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
sw.js                 offline support
vendor/               sql.js (MIT licence), used only for the import
```

## Licence

MIT
