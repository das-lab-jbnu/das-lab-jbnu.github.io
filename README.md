# DAS Lab website

## Updating Latest News

Edit `data/news.json` to add, update, or remove an entry. Each entry has a `date` (`YYYY-MM-DD`, or `YYYY-MM` if the day is unknown), a `category` (`research` or `event`), and English `text`. Add an optional `url` and `linkText` to link to a related article, paper, or photo. Links support HTTP(S) URLs and relative paths. Entries are sorted by date and paginated automatically. When entries share a date, they keep their order in the file.

Preview locally with `python3 -m http.server 8000` from the repository root, then open `http://localhost:8000/`. The news feed loads through HTTP, so use the local server when previewing.

## Updating Gallery

Add an entry to `data/gallery.json` with a unique `id`, an ISO `date` (`YYYY-MM-DD`, `YYYY-MM` if only the month is confirmed, or `null` for an unconfirmed date), an English `title` and `description`, and an `images` array. An event without photos can use an empty array. To link to related coverage, set `url` and an optional `linkText`. Put the image files under `assets/images/gallery/` and list each image with its repository-relative `src`, descriptive English `alt`, and optional `caption`. The first three images are previews. All images open in the lightbox. The gallery sorts by newest date, puts undated events last, and paginates automatically in groups of six events.

Preview the gallery at `http://localhost:8000/gallery.html` using the same local HTTP server.

### Importing new Gallery photos from `temp/`

Use the local `temp/` directory for original photos and staging files. Create it with `mkdir -p temp` if needed after cloning. Git ignores the entire directory and the Pages Jekyll configuration excludes it from the build. Preserve originals after each import.

Install Pillow once from the repository root:

```sh
python3 -m venv temp/.venv
temp/.venv/bin/python -m pip install 'Pillow>=9.1'
```

When asked to update Gallery from `temp/`, follow this workflow:

1. **Discover and review.** Recursively inspect JPG, JPEG, PNG, and WebP photos in `temp/`, excluding tooling and staging folders. Use filenames, folders, EXIF, and the supplied event information as evidence. Prioritize the supplied event date and English title. A folder such as `20261203_lig_seminar` is a classification clue. A capture timestamp, filesystem timestamp, or download date cannot confirm the event date by itself. Report ambiguous photos and photos with private or unsuitable content before including them.
2. **Match events and remove duplicates.** Check `data/gallery.json` for an existing event ID or matching date and title. Compare the SHA-256 of source bytes against other source files, existing `images[].sourceHash` values, and existing image files where available. Optimized files and differently compressed copies can have different hashes, so also review visually similar files. Record duplicate filenames in the report.
3. **Convert reviewed photos.** Use a staging folder inside `temp/` containing only the approved inputs. Group the copies under `YYYYMMDD_event_name` folders using a lowercase ASCII event name. Reuse the existing event folder for additional photos. For legacy events with flat image paths, use a year/event folder for new images and retain those existing paths. An event with a confirmed date of December 3, 2026, for example, can use `temp/import/20261203_lig_seminar/`. Run the optimizer on the reviewed staging tree:

```sh
temp/.venv/bin/python scripts/optimize_images.py temp/import assets/images/gallery --gallery-layout
```

The default full image is 1,600 px at quality 80 and the thumbnail is 480 px at quality 75. For slides, posters, or certificates with small text, use `--full-size` and `--full-quality` after checking readability. Thumbnail overrides are `--thumbnail-size` and `--thumbnail-quality`. Gallery mode produces names with a short ASCII stem and a fingerprint of the source bytes and conversion settings. Matching hashes reuse the same WebP pair. Animated sources yield a still image from the first frame.

4. **Register.** Add approved photos to the existing event or create a new entry for a confirmed event. Supply English event titles, descriptions, and alt text. Prefix the printed output paths with `assets/images/gallery/` when assigning `src` and `thumbnail`. Store the printed original digest as `sourceHash` on each new image to recognize the same file on later imports, even if settings change. Place up to three representative shots first. Other shots remain in the lightbox. Entries without `thumbnail` fall back to `src`.
5. **Validate.** Check every image path, source hash, event ID and date. Preview Gallery over HTTP at desktop and mobile sizes. Verify newest-first ordering, thumbnails, full images, pagination, and lightbox controls. Use `git ls-files -- temp` to check for tracked originals and `git check-ignore -v temp/import/example.jpg` to check the ignore rule. If tracked files are found, report them before any removal. Use a local-only preview for a checkout containing private originals.
6. **Report.** Give the source count, number of full and thumbnail files generated or reused, input and output bytes, savings, added and updated events, duplicate exclusions, changed files, unresolved items, and bytes of optimized assets to be included in Git. Keep originals in `temp/`. Commit or push only when separately requested.

## Updating Publications

Edit `data/publications.json` to add or update a public record. Use a unique `id`, a numeric publication `year`, and the verified publication `date` when available. Dates support `YYYY-MM-DD` or `YYYY-MM`. Enter the title, venue, and authors in publication order. Optional author fields are `aliases`, `dasMember`, `corresponding`, and `equalContribution`.

Use `conference`, `journal`, `preprint`, `book`, or `book-chapter` as the `type`. Set `scope` to `international` or `domestic` and `researchOrigin` to `das-lab` or `prior-pi` only when supported by the record. Unclassified items remain visible under All. Add verified resource URLs under `links`, and include `bibtex` only when the citation is verified. Keep optional research notes in `description`. Public preprints require `status: "public-preprint"` and a public `links.paper` or `links.pdf` URL. Keep private manuscripts outside the public repository.

Preview at `http://localhost:8000/publications.html` using the local HTTP server.

### Adding a publication PDF

1. Verify that the PDF can be shared publicly. Place it in `assets/publications/YYYY/conferences/` or `assets/publications/YYYY/journals/`, creating the directory as needed.
2. Read the PDF's first page, or extract its text with `pdftotext`. Verify the title, author order, venue, year, and DOI against the publication record. Search `data/publications.json` by DOI or title. Update the existing entry when there is a match, or add a new public record with the verified details.
3. Set `links.pdf` to the repository-relative file path, starting with `assets/`. Use the file's exact name and case, and retain any existing `links.paper` or `links.doi`. Optionally set the record's `pdfVersion` to `published`, `accepted`, or `preprint`. Local PDFs have separate view and download links. External PDF links open on the source site.
4. Preview over HTTP and verify both links. Slides, posters, code, and datasets can be linked through `links.slides`, `links.poster`, `links.code`, and `links.dataset`.
