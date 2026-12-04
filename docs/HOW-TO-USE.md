# How to use Succulent Collection

This guide covers everyday use of the phone app: adding plants, taking photos, recording growth and flowering, following seed batches, and keeping everything backed up in Dropbox.

The screenshots show sample plants.

**Contents**

1. [How it fits together](#1-how-it-fits-together)
2. [Getting started](#2-getting-started)
3. [Finding your way around](#3-finding-your-way-around)
4. [Plants](#4-plants)
5. [Seed batches](#5-seed-batches)
6. [Photos](#6-photos)
7. [Syncing and backups](#7-syncing-and-backups)
8. [Using your data in R or Excel](#8-using-your-data-in-r-or-excel)
9. [Sharing with a friend](#9-sharing-with-a-friend)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. How it fits together

The app keeps a copy of your collection on each device you use, so it works in the greenhouse without reception. Whenever it can reach the internet, it syncs that copy with your own Dropbox. Every device you connect ends up with the same collection.

```mermaid
flowchart LR
    phone["iPhone<br/>(home-screen app)"]
    laptop["Computer<br/>(web browser)"]
    dbx[("Your Dropbox<br/>Apps/Succulent Collection")]
    shiny["Desktop Shiny app<br/>collection.db + www/photos"]
    r["R or Excel"]

    phone <-->|sync| dbx
    laptop <-->|sync| dbx
    shiny -->|import once| laptop
    dbx -->|CSV tables| r
```

- Nothing is stored on a server run by anyone else. The app's code is on GitHub, and your data is on your devices and in your Dropbox.
- Each person signs in to their own Dropbox, so two people using the app never see each other's plants.

---

## 2. Getting started

You only need to do this once.

```mermaid
flowchart TD
    A["Open the app on your computer<br/>ollybolly.github.io/Succulent-Collection-Mobile"] --> B["Settings → Connect Dropbox<br/>and allow access"]
    B --> C["Settings → Import from the desktop app<br/>choose collection.db and the photos"]
    C --> D["The app uploads everything to Dropbox"]
    D --> E["On your iPhone, open the address in Safari<br/>Share → Add to Home Screen"]
    E --> F["Open it from the home screen<br/>Settings → Connect Dropbox"]
    F --> G["Your collection appears on the phone"]
```

### On your computer

1. Open **https://ollybolly.github.io/Succulent-Collection-Mobile/** in Chrome, Safari, Edge or Firefox.
2. Tap **Settings**, then **Connect Dropbox**. Dropbox asks whether to allow access. Tap **Allow**, and you're returned to the app, which now shows **Connected**.
3. In **Import from the desktop app**:
   - For **Database file**, choose `collection.db` from the Shiny app's folder (the folder that holds `app.R`).
   - For **Photos**, open the `www/photos` folder and select all the files, or tick **Choose a whole folder instead** and pick the folder.
   - Tap **Import**. Photos take a few seconds each to prepare.

You can run the import again at any time. Anything already imported is skipped, so it's safe to import the records first and add the photos later.

<table><tr>
<td><img src="images/settings-connect.png" width="250" alt="Settings before connecting Dropbox"></td>
<td><img src="images/settings-import.png" width="250" alt="Import from the desktop app"></td>
<td><img src="images/settings-connected.png" width="250" alt="Settings once connected"></td>
</tr><tr>
<td>Before connecting</td><td>Importing from the desktop app</td><td>Connected to Dropbox</td>
</tr></table>

### On your iPhone

1. Open the same address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open **Succulents** from your home screen. From now on, always use this icon, which opens the app full screen and works offline.
4. Go to **Settings → Connect Dropbox** and tap **Allow**. Dropbox then shows a code. Copy it, switch back to the app, paste it into **Code from Dropbox** and tap **Finish connecting**.

The code step only happens on the phone, because a home-screen app can't be reopened automatically after you sign in.

---

## 3. Finding your way around

The tabs along the bottom take you to the four parts of the app.

| Tab | What it's for |
|---|---|
| **Plants** | Your collection, grouped by genus |
| **Seeds** | Seed batches, from sowing to graduation |
| **Photos** | Every photo in one grid |
| **Settings** | Dropbox, importing and backups |

Most pages share the same pattern:

- The **+** button (bottom right) adds something new.
- **Edit** (top right) changes the details of the plant or batch you're looking at.
- Tapping a line in a **History** list opens that entry so you can change or delete it.
- Forms for quick entries (measurements, events and so on) slide up from the bottom. Tap **Save** to keep the entry or **Cancel** to close it.

---

## 4. Plants

### The plant list

<img src="images/plants-list.png" width="260" align="right" alt="Plant list">

- **Search** finds plants by genus, species, cultivar, common name, family, supplier, origin or notes.
- The **status buttons** (Active, All, Archived, Deceased, Gifted) filter the list. The app opens on **Active**.
- **Sort** switches between alphabetical (grouped by genus) and **recent activity**, which brings the plants you've worked on lately to the top.
- **Summer** and **Winter** labels show plants with a dormant season.
- Tap a plant to open its page.

The app remembers your search, filter and sort the next time you open it.

<br clear="right"/>

### A plant's page

<img src="images/plant-page-annotated.png" width="260" align="right" alt="Plant page with numbered parts">

1. **Main photo.** Tap to view full screen and swipe through all the plant's photos.
2. **Photo strip.** Tap any thumbnail to open that photo.
3. **Quick buttons** for the things you record most (see the table below).
4. **Details:** family, acquisition, origin, latest size and so on. Further down are your notes, a growth chart and the plant's history.
5. **Edit** changes the plant's details.
6. **Sync status** shows whether your latest changes have reached Dropbox.

<br clear="right"/>

| Button | What it records |
|---|---|
| **Take photo** | Opens the camera |
| **Add photos** | Picks one or more photos from your library |
| **Measure** | Height and width in mm, and the number of offsets, heads or pads |
| **Event** | Repotting, watering, fertilising, treatment, propagation, dormancy start or end, or a note |
| **Flowering** | Start and end dates, colour, pollination, whether seed set, and seed notes |
| **Soil mix** | Components and percentages. A new mix starts from the plant's previous one, so you only change what's different |

When you add a photo, you can change its date and add a caption before saving.

<table><tr>
<td><img src="images/sheet-measure.png" width="250" alt="Measurement form"></td>
<td><img src="images/sheet-flower.png" width="250" alt="Flowering form"></td>
<td><img src="images/sheet-mix.png" width="250" alt="Soil mix form"></td>
</tr><tr>
<td>Measurement</td><td>Flowering</td><td>Soil mix</td>
</tr></table>

### History and growth

<img src="images/plant-history.png" width="260" align="right" alt="Growth chart and history list">

The **Growth** chart appears once a plant has two or more measurements. It plots height and width over time, and dashed lines mark repotting.

**History** lists everything recorded for the plant, newest first, with coloured dots by type:

- pink ring: photos
- solid pink: flowering
- olive: measurements
- green: events and soil mixes

Tap an entry to change or delete it. To add photos of a flowering, tap the flowering entry and use the **Photo** or **Library** buttons in its form.

<br clear="right"/>

### Viewing photos and choosing the main photo

<img src="images/photo-viewer.png" width="260" align="right" alt="Full-screen photo viewer">

Tap the main photo or any thumbnail to open the viewer. Swipe left and right to move between photos.

- **Set as main photo** picks the photo shown at the top of the plant's page and in the plant list. Otherwise the newest photo is used.
- **Edit** changes the photo's date or caption.
- **Delete** removes the photo from every device.

<br clear="right"/>

### Adding and editing a plant

<img src="images/plant-form.png" width="260" align="right" alt="Plant form">

Tap **+** on the plant list to add a plant, or **Edit** on a plant's page to change one. Only **Genus** is required.

- Many fields suggest values you've used before (genus, family, supplier, origin), so you rarely need to type them out in full.
- When you enter a genus you've used before, the **family** fills in automatically. If you set or change a family, the app offers to update the other plants of that genus too.
- **Status** keeps a plant's history when it dies or is given away. Set it to Deceased or Gifted, and the plant drops out of the Active list without losing its records.
- **Duplicate** (at the bottom of the edit form) copies a plant's details, which is useful for several plants of the same species.
- **Delete plant** removes the plant and all its history and photos from every device. Changing the status is usually the better choice.

<br clear="right"/>

---

## 5. Seed batches

Each batch follows the same path from sowing to graduation:

```mermaid
flowchart LR
    S[Sown] --> G[First germination] --> O[Enclosure opened] --> R[Enclosure removed] --> P["Graduate<br/>(new plant linked to the batch)"]
    C["Seedling counts<br/>with photos"] -.-> G & O & R
    E["Events: treatments,<br/>pathogens, thinning"] -.-> G & O & R
```

<table><tr>
<td><img src="images/seeds-list.png" width="250" alt="Seed batch list"></td>
<td><img src="images/sowing-page.png" width="250" alt="Seed batch page"></td>
<td><img src="images/sowing-stages.png" width="250" alt="Stages and details"></td>
</tr><tr>
<td>Seed batches</td><td>A batch's page</td><td>Stages and details</td>
</tr></table>

### Starting a batch

On the **Seeds** tab, tap **+**. Enter the genus, species, seed origin, number of seeds and sow date, plus any notes on the enclosure, heat mat, lighting and watering.

### Following its progress

- **Stages:** tap **Set** beside a stage to record the date it happened (it fills in today's date, which you can change). Tap **Change** to correct a date.
- **Count:** records how many seedlings are alive. You can attach photos to a count, which builds a photo diary of the batch. The figures at the top show seeds sown, seedlings surviving and the percentage of seeds.
- **Event:** records treatments, pathogens (fungus, rot or other), thinning and pricking out.
- **Survival chart:** appears once you have counts. Dashed lines mark events.
- **Status:** when a batch is finished, set its status to **Finished** (under **Details**) to move it off the Active list.

<img src="images/sheet-count.png" width="260" align="right" alt="Seedling count form">

### Graduating seedlings

When a seedling is ready to join the main collection, tap **Graduate**. The app opens a new plant form with the name, source ("seed") and batch filled in. Save it and the plant shows up in your collection, with a link back to the batch. The batch page lists every plant graduated from it.

<br clear="right"/>

---

## 6. Photos

<img src="images/photos-grid.png" width="260" align="right" alt="Photos grid">

The **Photos** tab shows every photo, newest first.

- Filter by **Plants** or **Seed batches**, or type a name in the search box.
- **Plants without photos** lists active plants that still need one. It's a handy checklist for a photo round of the collection.
- Tap a photo to view it, then **Open plant** to go to its page.

Photos are saved at up to 2000 pixels on the long side. On a phone that didn't take a photo, the app first downloads a small preview and only fetches the full image when you open it, which saves space on the phone.

<br clear="right"/>

---

## 7. Syncing and backups

### What the sync label means

The label at the top of the screen shows how things stand with Dropbox:

| Label | Meaning |
|---|---|
| **Synced** | Everything on this device is in Dropbox |
| **Syncing** or **Uploading photos 3/10** | Sync is under way |
| **Offline** | No connection. Keep working, and the app syncs when you're back online |
| **Sync failed** | Dropbox couldn't be reached. Tap the label to try again |

The app syncs when you open it, a few seconds after you make a change, and when your connection returns. **Settings → Sync now** syncs straight away.

### When two devices change the same thing

```mermaid
sequenceDiagram
    participant P as iPhone
    participant D as Dropbox
    participant C as Computer
    P->>D: Adds a measurement (10:00)
    C->>D: Edits the plant's notes (10:05)
    D-->>P: Receives the new notes
    D-->>C: Receives the measurement
    Note over P,C: Both devices now hold both changes
```

Changes to different things (a new measurement on the phone, new notes on the computer) are combined. If the same item is changed on two devices, the most recent change is kept. Deletions reach every device too.

### Keeping data safe on the phone

- Use the app from the home-screen icon. iPhones keep data for home-screen apps more reliably than for websites in Safari.
- **Settings → Ask this device to keep the app's data** asks the phone not to clear the app's storage when space is low.
- Dropbox is your backup. If you lose or replace your phone, install the app again, connect Dropbox, and everything comes back.
- **Settings → Remove all data from this device** clears this device only. Anything already synced stays in Dropbox.

### Extra backups

**Settings → Download records (JSON)** saves every record (without photos) as a single file. **Download plant list (CSV)** saves the plant list as a spreadsheet.

---

## 8. Using your data in R or Excel

In Dropbox, the app's folder is **Apps → Succulent Collection** and holds:

| File | Contents |
|---|---|
| `collection.json` | Every record: plants, measurements, events, flowering, soil mixes, seed batches, counts, photo details |
| `photos/` | Your photos as ordinary JPEG files |
| `tables/` | CSV tables, written when you tap **Settings → Save CSV tables to Dropbox** |

The CSV tables are `plants`, `measurements`, `events`, `flowering`, `soil_mixes`, `sowings`, `seedling_counts`, `sowing_events` and `photos`. Each row has an `id`, and child tables link back through `plantId` or `sowingId`.

Reading them in R:

```r
library(readr)
library(dplyr)

dir <- "~/Dropbox/Apps/Succulent Collection/tables"
plants <- read_csv(file.path(dir, "plants.csv"))
meas   <- read_csv(file.path(dir, "measurements.csv"))

growth <- meas |>
  left_join(plants, by = c("plantId" = "id")) |>
  select(genus, species, date, heightMm, widthMm)
```

Or read everything at once from the JSON file:

```r
records <- jsonlite::fromJSON("~/Dropbox/Apps/Succulent Collection/collection.json")$records
table(records$type)
```

The CSV tables are a snapshot. Tap **Save CSV tables to Dropbox** again whenever you want fresh copies.

---

## 9. Sharing with a friend

Send your friend the link: **https://ollybolly.github.io/Succulent-Collection-Mobile/**

They follow [Getting started](#2-getting-started) with their own Dropbox account. Their collection goes into their Dropbox and yours stays in yours.

A new Dropbox app only lets its owner connect. Before your friend can connect, open the [Dropbox App Console](https://www.dropbox.com/developers/apps), choose the app, and on its **Settings** tab click **Enable additional users** (next to **Development users**). That allows a small group of people. To share it widely, choose **Apply for production** instead.

---

## 10. Troubleshooting

**Dropbox says the redirect URI doesn't match.**
The address in the Dropbox App Console (**Settings → Redirect URIs**) must match the app's address exactly, including capital letters and the slash at the end: `https://ollybolly.github.io/Succulent-Collection-Mobile/`

**On the iPhone, connecting goes to Dropbox but never comes back.**
That's expected in the home-screen app. Copy the code that Dropbox shows, switch back to the app and paste it into **Code from Dropbox**.

**Sync failed.**
Check the phone has a connection, then tap the label. If it keeps failing, go to **Settings → Disconnect Dropbox on this device** and connect again. Your data on the device is kept.

**Photos show as a grey box on one device.**
They're still downloading from Dropbox. Give it a minute with the app open.

**The app looks out of date after an update.**
Close the app completely and open it again. It picks up new versions the second time it opens after an update.

**The import says some photos were not imported.**
Their files weren't selected. Run the import again and select every file in `www/photos`. Records already imported are skipped.

**I deleted something by mistake.**
Deletions sync to every device. Dropbox keeps earlier versions of files, so `collection.json` can be restored from **Version history** on the Dropbox website. Talk to whoever maintains your copy of the app before doing this.
