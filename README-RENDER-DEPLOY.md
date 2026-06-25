# Putting Your Check-in App Online — Beginner Guide (No Tech Knowledge Needed)

Follow every step in order. Don't skip ahead. Each step says exactly what to click.

By the end, you'll have a permanent link like `https://your-app-name.onrender.com` that both iPhones can open in Safari — forever, for free, with nothing to keep running on either phone.

---

## Part 1 — Create a GitHub account (5 minutes)

GitHub is just a free online storage place for your app's code. Render reads your code from there.

1. Go to **github.com** in your browser.
2. Click **Sign up** (top right).
3. Enter an email, create a password, pick a username.
4. Verify your email when GitHub sends you a code.

That's it. You now have a GitHub account.

---

## Part 2 — Upload your app's code to GitHub (10 minutes)

1. While logged into GitHub, go to **github.com/new** (this creates a new "repository," which just means a project folder).
2. **Repository name**: type `fola-checkin-app` (or anything you like, no spaces).
3. Leave it set to **Public**.
4. Do **not** tick any of the checkboxes (no README, no .gitignore, no license) — leave them all blank.
5. Click the green **Create repository** button.
6. You'll land on a mostly empty page. Look for a link or button that says **"uploading an existing file"** — click it.
7. Now open the ZIP file I gave you on your computer, and **extract/unzip it first** (right-click the ZIP → "Extract All" on Windows, or double-click on Mac).
8. Open the extracted folder. Select **everything inside it** (all files and folders — `src`, `public`, `package.json`, etc.) and **drag them all** into the GitHub upload box in your browser.

   **Important**: drag the *contents* of the folder, not the folder itself. If you drag the outer folder, GitHub will nest everything one level too deep and Render won't find your app.

9. Wait for the upload bar to finish (it may take a minute).
10. Scroll down, and click the green **Commit changes** button.

Your code is now on GitHub.

---

## Part 3 — Create a free Render account (3 minutes)

1. Go to **render.com**.
2. Click **Get Started** or **Sign Up**.
3. Choose **Sign up with GitHub** — this is the easiest option since it connects the two automatically.
4. Approve the connection when GitHub asks if Render can access your account.

---

## Part 4 — Tell Render to run your app (10 minutes)

1. On the Render dashboard, click **New** (top right) → **Web Service**.
2. You'll see a list of your GitHub repositories. Find `fola-checkin-app` and click **Connect**.
3. Render will show you a settings form. Fill it in exactly like this:

   | Field | What to enter |
   |---|---|
   | **Name** | `fola-checkin` (or anything, this becomes part of your link) |
   | **Region** | Pick the one closest to you, e.g. Frankfurt (EU) or any default |
   | **Branch** | leave as `main` |
   | **Root Directory** | leave blank |
   | **Build Command** | `npm install` |
   | **Start Command** | `npm start` |
   | **Instance Type** | choose **Free** |

4. Scroll down to **Environment Variables**. Click **Add Environment Variable** and add each of these one at a time:

   | Key | Value |
   |---|---|
   | `ADMIN_PASSWORD` | a real password only you and trusted staff know |
   | `SESSION_SECRET` | any long random text, e.g. `kjsdf83hf9283hfwiu3hf928fh298fh` |
   | `EVENT_NAME` | `Fola's Birthday Party` |
   | `GUEST_ID_PREFIX` | `BD` |
   | `DATA_DIR` | `/var/data` |

5. Scroll further down to **Disks** (sometimes called "Add Disk"). This is the **most important step** — without it, your guest list will disappear every time the app restarts.
   - Click **Add Disk**.
   - **Name**: `checkin-data`
   - **Mount Path**: `/var/data`
   - **Size**: 1 GB is more than enough (still free).
   - Click **Save** or **Add**.

6. Click the big **Create Web Service** / **Deploy Web Service** button at the bottom.

Render will now build and start your app. This takes 2–5 minutes. You'll see a log scrolling on screen — when it says something like `QR check-in app running at http://localhost:...`, it's done.

---

## Part 5 — Get your link

At the top of the Render page, you'll see your app's URL, something like:

```
https://fola-checkin.onrender.com
```

That's your permanent link.

- **Admin page**: `https://fola-checkin.onrender.com/admin`
- **Scanner page**: `https://fola-checkin.onrender.com/scan`

Open each on both iPhones in Safari. Add both to the Home Screen (Share button → **Add to Home Screen**) so they're one tap away.

---

## Part 6 — One thing to know about the free plan

Render's free tier "falls asleep" after about 15 minutes with no visitors, and takes **10–30 seconds to wake up** the next time someone opens the link. This only affects the *first* person to open it after a quiet period — once it's awake, it stays fast for everyone until it goes quiet again.

For the event itself:
- Open `/scan` and `/admin` on both phones **5–10 minutes before guests start arriving**, so the app is already awake.
- If it's been sitting unused for a while mid-event and a scan seems stuck, just wait 10–20 seconds and try again — it's waking up, not broken.

This delay is the only real trade-off for using the free tier. If it ever bothers you, Render's paid tier removes it for about $7/month, but the free tier is genuinely fine for a one-day event if you keep the page open beforehand.

---

## Before guests arrive

1. Open `/admin`, log in with the password you set in Step 4.
2. Delete the sample guests (or reset them) and import your real list, or add guests manually.
3. Generate invitations and send them out, or print the QR codes.
4. Test: scan one real QR code, confirm "checked in," scan it again, confirm "already checked in," then **reset** that test guest.

---

## If something goes wrong

**The page won't load at all**
Go back to your Render dashboard, click on your service, and check the **Logs** tab for red error text. Most often this means an environment variable was typed wrong — double check Step 4's table against what you entered.

**"Invalid password" when logging into /admin**
Check the `ADMIN_PASSWORD` value you set in Render's Environment Variables tab — it must match exactly what you type into the login box.

**Guest list disappeared**
This means the Disk step (Part 4, step 5) wasn't set up, or `DATA_DIR` wasn't set to `/var/data` exactly. Go to your Render service → **Disks** tab and confirm a disk is mounted at `/var/data`, and check **Environment** tab to confirm `DATA_DIR=/var/data` is there.

**Camera won't open on /scan**
Make sure you're using the `https://...onrender.com` link, not anything else. Make sure you tapped "Allow" when Safari asked for camera permission — if you tapped "Don't Allow" by accident, go to iPhone Settings → Safari → Camera, and reset that permission.
