# How to use Succulent Collection

![The app in use: plant list, photo grid and a plant's flowering history](images/hero.jpg)

This guide covers everyday use of the phone app: adding plants, taking photos, recording growth and flowering, following seed batches, and keeping everything backed up in Dropbox.

Some of the screenshots show sample plants.

**Contents**

1. [How it fits together](#1-how-it-fits-together)
2. [Setting up the app](#2-setting-up-the-app)
3. [Finding your way around](#3-finding-your-way-around)
4. [Plants](#4-plants)
5. [Seed batches](#5-seed-batches)
6. [Photos](#6-photos)
7. [Syncing and backups](#7-syncing-and-backups)
8. [Importing and exporting](#8-importing-and-exporting)
9. [Sharing with a friend](#9-sharing-with-a-friend)
10. [Troubleshooting](#10-troubleshooting)

---

## 1. How it fits together

There are three ways to keep your collection: the app on your iPhone, the same app in a web browser on your computer, and the original R Shiny desktop app. The iPhone and the browser each keep a copy and sync through your own Dropbox, so they always show the same collection, even without reception. The Shiny app keeps its own database on your computer and doesn't sync with the other two.

<p align="center"><img src="images/how-it-fits-together.png" alt="How the app fits together: the iPhone and computer versions both sync with your Dropbox. The R Shiny desktop app keeps its own database."></p>

- Nothing is stored on a server run by anyone else. The app's code is on GitHub. Your phone or browser downloads a small copy of it (well under 1 MB) and keeps it, so the app runs on your device and works offline. Your data stays on your devices and in your Dropbox.
- Each person signs in to their own Dropbox, so two people using the app never see each other's plants.
- A collection kept in the Shiny app can be copied into the phone app (see [section 8, Importing and exporting](#8-importing-and-exporting)).

---

## 2. Setting up the app

### Overview of setup

You can use the app on your iPhone, on your computer, or on both. You don't need both. Each one you connect to your Dropbox stays in sync with the others. Set up whichever you want once, following its part below.

<p align="center"><img src="images/setup-overview.png" alt="Setup overview: open the app on a computer, an iPhone or both, connect each to Dropbox, and every device shows the same plants."></p>

### Detailed setup

#### On your computer

1. Open **https://ollybolly.github.io/Succulent-Collection-Mobile/** in Chrome, Safari, Edge or Firefox.
2. Tap **Settings**, then **Connect Dropbox**. Dropbox asks whether to allow access. Tap **Allow**, and you're returned to the app, which now shows **Connected**.

Once connected, the label at the top of the screen says **Synced**.

![Settings before connecting, importing, and connected](images/getting-started.png)

#### On your iPhone

1. Open the same address in **Safari**.
2. Tap the **Share** button, then **Add to Home Screen**, then **Add**.
3. Open **Succulents** from your home screen. From now on, always use this icon, which opens the app full screen and works offline.
4. Go to **Settings → Connect Dropbox** and tap **Allow**. Dropbox then shows a code. Copy it, switch back to the app, paste it into **Code from Dropbox** and tap **Finish connecting**.

The code step only happens on the phone, because a home-screen app can't be reopened automatically after you sign in.

#### On an Android phone (not yet tested)

The app should also work on Android phones, but it hasn't been tested on one yet.

1. Open the same address in **Chrome**.
2. Tap the **⋮** menu, then **Add to Home screen** or **Install app**.
3. Open **Succulents** from your home screen.
4. Go to **Settings → Connect Dropbox** and tap **Allow**. If Dropbox shows a code, copy it, switch back to the app, paste it into **Code from Dropbox** and tap **Finish connecting**.

---

## 3. Finding your way around

The tabs along the bottom take you to the five parts of the app.

| Tab | What it's for |
| --- | --- |
| **Plants** | Your collection, grouped by genus |
| **Collection** | A picture of the whole collection by family and genus, and a map of where your plants come from |
| **Seeds** | Seed batches, from sowing to graduation |
| **Photos** | Every photo in one grid |
| **Settings** | Dropbox, importing, backups, and a QR code for sharing the app |

Most pages share the same pattern:

- The **+** button (bottom right) adds something new.
- **Edit** (top right) changes the details of the plant or batch you're looking at.
- Tapping a line in a **History** list opens that entry so you can change or delete it.
- Forms for quick entries (measurements, events and so on) slide up from the bottom. Tap **Save** to keep the entry or **Cancel** to close it.

---

## 4. Plants

### The plant list

- **Search** finds plants by genus, species, cultivar, common name, family, supplier, origin or notes.
- The **status buttons** (Active, All, Archived, Deceased, Gifted) filter the list. The app opens on **Active**.
- The **water** and **dormancy** menus under them narrow the list further, for example to only three-drop plants, or only summer-dormant ones. A menu turns green while it's filtering. Set it back to *any* to show everything again.
- **Sort** switches between alphabetical (grouped by genus) and **recent activity**, which brings the plants you've worked on lately to the top.
- **Summer dormant** and **Winter dormant** labels show plants that rest in that season. **Bimodal dormant** marks plants that grow in spring and autumn and rest in both summer and winter, so they're best watered in the shoulder seasons.
- Blue drops beside a name show how much water a plant needs compared with your others: one drop for low, two for medium, three for high. Set this with **Water needs** when editing a plant.
- Tap a plant to open its page.

The app remembers your search, filter and sort the next time you open it.

### Seeing the whole collection

The **Collection** tab has two views, **Sunburst** and **Map**, chosen with the switch at the top.

#### Sunburst

The sunburst shows your collection by family and genus. Families make the inner ring and genera the outer ring, and each slice is sized by the number of plants. It's also a quick way to find plants without scrolling.

- Tap a **family** to zoom in. The inner ring then shows its genera and the outer ring their species.
- Tap a **genus** or **species** to show its full name and number of plants in the centre, with the slice outlined. This helps with thin slices whose names don't fit. Tap **Show plants** in the centre, or tap the slice again, to open the plant list showing only those plants. Tap **Show all plants** there to go back to the full list.
- To read lots of thin slices quickly, **press and hold** on the chart for a moment, then **slide** your finger around it. The centre names each slice as your finger passes over it, families included. When you lift your finger the last name stays, with **Show plants** (or **Zoom in** for a family). A quick swipe still scrolls the page. On a computer, hovering over the chart does the same.
- Tap the **centre** to clear the name, or to zoom back out.
- The list under the chart has the same families and genera, which is easier for small groups with thin slices.
- **Active plants** and **All plants** at the top choose whether archived, deceased and gifted plants are included.
- **Order** sets how slices are arranged around the chart, going clockwise from the top. **Largest first** puts the biggest groups first. **A–Z** is alphabetical, which helps when looking for a name. **Related families** follows the APG IV flowering plant classification, so related families sit side by side, for example Aizoaceae next to Cactaceae in the Caryophyllales. Genera are A–Z within each family. Older family names such as Asclepiadaceae sit beside the family they now belong to, and families the app doesn't know go at the end. Colours stay the same whichever order you choose.

The chart starts at family, so plants without a family set are grouped under **Family not set**.

![Collection tab: the whole collection, zoomed in to a family, and the plants in a genus (sample plants)](images/collection.png)

#### Map

The map puts a point on each place your plants come from, using each plant's **Geographic origin**. Each point is a small pie coloured by family, using the same colours as the sunburst, and the number in it is the number of plants.

- Drag to move the map. Pinch, or use **+** and **−**, to zoom.
- The buttons above the map jump to **My plants** (all your points), the **World**, or the main succulent regions: Africa and Arabia, southern Africa, Madagascar, Mexico and the US, and South America.
- Tap a point to list its plants underneath. Tap a plant to open it, and the back arrow brings you back to the map.
- The **Places** list under the map has every place, which is easier when points overlap.

Write the origin as a country, or a state, province or region and its country, such as *Oaxaca, Mexico*, *Namaqualand, South Africa* or *southern Madagascar*. The app knows countries, states and provinces, deserts and other named regions, and the main succulent areas such as the Richtersveld, Knersvlakte and Little Karoo. Words like *northern* or *south-western* move the point within the place. Towns work too when the country is included, such as *Springbok, South Africa*.

Points sit in the middle of the place named, so they show the region a plant comes from, not an exact locality. A plant's page shows how its origin was read, for example "On the map as Namaqualand, South Africa".

Plants that aren't on the map are listed at the bottom:

- **Origin not set.** Tap to see these plants, then open each one and tap **Edit** to add its origin.
- **Garden origin or unknown.** Origins such as *cultivated*, *hybrid* or *unknown*.
- **Origin not recognised.** Each plant is listed with the origin it has. Adding the country usually fixes it.

![Collection map zoomed to southern Africa, with one place selected and its plants listed (sample plants)](images/map.png)

### A plant's page

The numbers match the screenshot of the plant page below.

![Plant list, plant page with numbered parts, and a plant's history](images/plant-screens.png)

1. **Main photo.** Tap to view full screen and swipe through all the plant's photos.
2. **Photo strip.** Tap any thumbnail to open that photo.
3. **Quick buttons** for the things you record most (see the table below).
4. **Details:** family, acquisition, origin, latest size and so on. Further down are your notes, a growth chart and the plant's history.
5. **Edit** changes the plant's details.
6. **Sync status** shows whether your latest changes have reached Dropbox.

| Button | What it records |
| --- | --- |
| **Take photo** | Opens the camera |
| **Add photos** | Picks one or more photos from your library |
| **Paste photo** | Uses a photo you've copied, handy for older photos that are easier to find in the Photos app by searching or scrolling there. In Photos, open the photo, tap **Share**, then **Copy Photo**, come back and tap **Paste photo**. iPhone shows a small **Paste** bubble to confirm. If the photo doesn't come through that way, a box opens: touch and hold in it, then tap **Paste**. Seed batches have the same button, and the flowering and seedling count forms have a **Paste** button too. |
| **Measure** | Height and width in mm, and the number of offsets, heads or pads |
| **Event** | Repotting, watering, fertilising, treatment, propagation, dormancy start or end, or a note |
| **Flowering** | Start and end dates, colour, pollination, whether seed set, and seed notes |
| **Soil mix** | Components and percentages. A new mix starts from the plant's previous one, so you only change what's different |

When you add a photo, you can change its date and add a caption before saving.

![Measurement, flowering and soil mix forms](images/entry-forms.png)

#### Opening the Measure app (iPhone and iPad)

The measurement form can have a button that opens Apple's **Measure** app. Web apps can't open it directly, so the button runs a Shortcut that does. Set it up once on each iPhone or iPad:

1. Open the **Shortcuts** app and tap **+**.
2. Tap **Search Actions** (or **Add Action**), find **Open App** and add it.
3. Tap **App** in the action and choose **Measure**.
4. Tap the name at the top, choose **Rename** and call it **Open Measure**. Tap **Done**.
5. In this app, go to **Settings → Measure app button**, tick **Show the button when adding a measurement** and tap **Test it**.

The first time, iOS asks whether to open Shortcuts. After measuring, switch back to this app. Anything you typed in the form is still there. Measure shows centimetres by default, so multiply by 10 for millimetres.

### History and growth

The **Growth** chart appears once a plant has two or more measurements. It plots height and width over time, and dashed lines mark repotting.

**History** lists everything recorded for the plant, newest first, with coloured dots by type:

- pink ring: photos
- solid pink: flowering
- olive: measurements
- green: events and soil mixes

Tap an entry to change or delete it. To add photos of a flowering, tap the flowering entry and use the **Photo** or **Library** buttons in its form.

### Viewing photos and choosing the main photo

Tap the main photo or any thumbnail to open the viewer. Swipe left and right to move between photos.

- **Set as main photo** picks the photo shown at the top of the plant's page and in the plant list. Otherwise the newest photo is used.
- **Edit** changes the photo's date or caption.
- **Delete** removes the photo from every device.

### Adding and editing a plant

Tap **+** on the plant list to add a plant, or **Edit** on a plant's page to change one. Only **Genus** is required.

- Many fields suggest values you've used before (genus, family, supplier, origin), so you rarely need to type them out in full.
- When you enter a genus you've used before, the **family** fills in automatically. If you set or change a family, the app offers to update the other plants of that genus too.
- **Status** keeps a plant's history when it dies or is given away. Set it to Deceased or Gifted, and the plant drops out of the Active list without losing its records.
- **Llifle page** can be left blank. The plant's page then shows **Find on LLIFLE**, which searches llifle.com for the genus and species and opens the top result. To save the page, copy its address (in Safari, tap Share, then Copy), come back to the app and tap **Paste address** on the plant's page. **Change** lets you edit or remove a saved address.
- **Duplicate** (at the bottom of the edit form) copies a plant's details, which is useful for several plants of the same species.
- **Delete plant** removes the plant and all its history and photos from every device. Changing the status is usually the better choice.

![Photo viewer and plant form](images/viewer-form.png)

---

## 5. Seed batches

Each batch follows the same path from sowing to graduation:

<p align="center"><img src="images/seed-batch-stages.png" alt="Seed batch stages: sown, first germination, enclosure opened, enclosure removed, graduate to a plant." width="220"></p>

Record seedling counts, photos and events (treatments, pathogens, thinning) at any time along the way.

![Seed batch list, new seed batch form, batch page and stages](images/seed-screens.png)

### Starting a batch

On the **Seeds** tab, tap **+**. Enter the genus, species, seed origin, number of seeds and sow date, plus any notes on the enclosure, heat mat, lighting and watering.

### Following its progress

- **Stages:** tap **Set** beside a stage to record the date it happened (it fills in today's date, which you can change). Tap **Change** to correct a date.
- **Count:** records how many seedlings are alive. You can attach photos to a count, which builds a photo diary of the batch. The figures at the top show seeds sown, seedlings surviving and the percentage of seeds.
- **Event:** records treatments, pathogens (fungus, rot or other), thinning and pricking out.
- **Survival chart:** appears once you have counts. Dashed lines mark events.
- **Status:** when a batch is finished, set its status to **Finished** (under **Details**) to move it off the Active list.

### Graduating seedlings

When a seedling is ready to join the main collection, tap **Graduate**. The app opens a new plant form with the name, source ("seed") and batch filled in. Save it and the plant shows up in your collection, with a link back to the batch. The batch page lists every plant graduated from it.

---

## 6. Photos

The **Photos** tab shows every photo, newest first.

- Filter by **Plants** or **Seed batches**, or type a name in the search box.
- **Plants without photos** lists active plants that still need one. It's a handy checklist for a photo round of the collection.
- Tap a photo to view it, then **Open plant** to go to its page.

Photos are saved at up to 2000 pixels on the long side. On a phone that didn't take a photo, the app first downloads a small preview and only fetches the full image when you open it, which saves space on the phone.

![Photos tab](images/photos-tab.png)

---

## 7. Syncing and backups

### What the sync label means

The label at the top of the screen shows how things stand with Dropbox:

| Label | Meaning |
| --- | --- |
| **Synced** | Everything on this device is in Dropbox |
| **Syncing** or **Uploading photos 3/10** | Sync is under way |
| **Offline** | No connection. Keep working, and the app syncs when you're back online |
| **Sync failed** | Dropbox couldn't be reached. Tap the label to try again |

The app syncs when you open it, a few seconds after you make a change, and when your connection returns. **Settings → Sync now** syncs straight away.

### When two devices change the same thing

<p align="center"><img src="images/sync-two-devices.png" alt="Sync: the iPhone adds a measurement and the computer edits notes; after syncing through Dropbox both devices hold both changes."></p>

Changes to different things (a new measurement on the phone, new notes on the computer) are combined. If the same item is changed on two devices, the most recent change is kept. Deletions reach every device too.

### Keeping data safe on the phone

- Use the app from the home-screen icon rather than in the regular browser. iPhones keep data for home-screen apps more reliably than for websites in Safari.
- **Settings → Ask this device to keep the app's data** asks the phone not to clear the app's storage when space is low.
- Dropbox is your backup. If you lose or replace your phone, install the app again, connect Dropbox, and everything comes back.
- **Settings → Remove all data from this device** clears this device only. Anything already synced stays in Dropbox.

### Extra backups

**Settings → Download records (JSON)** saves every record (without photos) as a single file. **Download plant list (CSV)** saves the plant list as a spreadsheet.

---

## 8. Importing and exporting

Most people won't need this section. It covers copying a collection in from the R Shiny desktop app, and getting your data out to analyse in R or Excel.

### Importing from the Shiny app

If you already keep your collection in the R Shiny desktop app, you can copy it into the phone app once. Do this on your computer.

1. Open the app in your browser and check Dropbox is connected (**Settings**).
2. In **Settings → Import from the desktop app**:
    - For **Database file**, choose `collection.db` from the Shiny app's folder (the folder that holds `app.R`).
    - For **Photos**, open the `www/photos` folder and select all the files, or tick **Choose a whole folder instead** and pick the folder.
    - Tap **Import**. Photos take a few seconds each to prepare.
3. The app uploads everything to Dropbox, and your phone picks it up the next time it syncs.

You can run the import again at any time. Anything already imported is skipped, so it's safe to import the records first and add the photos later. Changes you make later in the Shiny app don't reach the phone app unless you import again.

### Exporting to R or Excel

In Dropbox, the app's folder is **Apps → Succulent Collection** and holds:

| File | Contents |
| --- | --- |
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

They follow [Setting up the app](#2-setting-up-the-app) (section 2) with their own Dropbox account. Their collection goes into their Dropbox and yours stays in yours.

If Dropbox says the app can't be connected to their account, they should ask the person who shared the app with them.

---

## 10. Troubleshooting

**On the iPhone, connecting goes to Dropbox but never comes back.**
That's expected in the home-screen app. Copy the code that Dropbox shows, switch back to the app and paste it into **Code from Dropbox**.

**Sync failed.**
Check the phone has a connection, then tap the label. If it keeps failing, go to **Settings → Disconnect Dropbox on this device** and connect again. Your data on the device is kept.

**Photos show as a grey box on one device.**
They're still downloading from Dropbox. Give it a minute with the app open.

**The app looks out of date after an update.**
Close the app completely and open it again while you have a connection. It fetches the latest version each time it opens online.

**The import says some photos were not imported.**
Their files weren't selected. Run the import again and select every file in `www/photos`. Records already imported are skipped.

**I deleted something by mistake.**
Deletions sync to every device. Dropbox keeps earlier versions of files, so `collection.json` can be restored from **Version history** on the Dropbox website. Talk to whoever maintains your copy of the app before doing this.
