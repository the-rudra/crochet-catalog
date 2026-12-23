# Agent Instructions

## Automated Photo-to-Catalog Workflow

When the user says **"process raw-photos and publish"**, follow this exact workflow:

1. **List new raw photos**: List all image files in `raw-photos/` (ignoring `raw-photos/done/`).
2. **Visually inspect each image**: Inspect each image directly to identify what the handmade crochet item is, its yarn colors, and its best matching category from `CATEGORIES` in `src/App.jsx` (`Bags & Pouches`, `Gifts & Plushies`, `Home Decor`, `Wearables`).
3. **Choose title and slug**: Come up with a clean, cute product title and a URL-friendly slug (e.g., `daisy-granny-square-tote`).
4. **Process each image**: Run:
   ```bash
   node scripts/process-photos.js "<original-filename>" "<slug>"
   ```
   This auto-rotates, center-crops to 4:5 (`800x1000`), applies a subtle warm/bright boost, saves the result as `public/images/<slug>.webp`, and moves the original file into `raw-photos/done/`.
5. **Update the catalog**: Add the new item(s) to `CATALOG_ITEMS` in `src/App.jsx` matching the exact existing schema:
   - `id`: `'<slug>'`
   - `title`: clean, cute product title
   - `category`: one of the values from `CATEGORIES` in `src/App.jsx` (excluding `'All'`)
   - `image`: `'/images/<slug>.webp'` (or for items with multiple photos, use `images: ['/images/<slug>-1.webp', '/images/<slug>-2.webp']` instead of `image`)
   - `description`: warm 2-sentence description
   - `colors`: accurate array of `{ name, hex }` objects matching the yarn colors seen in the photo
   - `customizable`: `true`
   - `leadTime`: sensible estimate (e.g., `'2–3 days'`, `'3–5 days'`)
   - `featured`: `false`
6. **Verify and publish**: Run `npm run build` to verify zero errors, then run `git add`, `git commit`, and `git push`.
