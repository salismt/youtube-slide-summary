---
name: youtube-slide-summary
description: Turn a YouTube talk, keynote, conference session or lecture with slides into a verified slide-by-slide summary document with a real screenshot of every slide, written into a Google Doc. Captures frames straight from the YouTube player in the ego-browser, detects each slide change, pulls the transcript, reads every number off the slides, and pastes the summary plus inline screenshots into a new or existing Google Doc. Use it whenever the user shares a YouTube link and wants it summarized "with screenshots", "with the slides", "slide by slide", as notes, a knowledge base or a doc; when they ask to add slide screenshots to an existing summary doc; or when they want to check an existing talk summary against the video. Prefer it over a plain summary any time the video has slides and the result should live in Google Docs.
---

# YouTube slide summary

Make a summary of a slide-based YouTube talk that a reader can trust: every slide shown as a
screenshot, every timestamp clickable, every number read off the slide, every claim backed by
the transcript. The usual result is a native Google Doc; a local Markdown copy and the JPEGs
are kept too.

Why the care: AI-written talk summaries drift. The doc this skill was built from had timestamps
10–60 s off, 12 missing slides, a made-up closing line and rounded numbers. Looking at the
actual frames fixes all of that, so the workflow is built around frames, not around memory.

## What you need

- The YouTube URL. Optionally an existing doc to update, or a title for a new doc.
- `ego-browser` ([ego lite](https://lite.ego.app/); load its skill and run `ego-browser skill` first; this skill only adds actions on top).
  Use an ego-browser profile that is signed in to YouTube and Google: the Doc is written, and exported for checking, through that login. Don't switch to another browser partway.
- Python 3 with Pillow.

Scripts live in `scripts/` next to this file. `S=<this skill dir>/scripts` below.

- `egob.sh '<json>'` runs one browser action from `actions.mjs`: `open`, `scan`, `grab`,
  `transcript`, `doc`, `paste`, `images`, `export`, `finish`. Each prints one JSON line.
  All paths in the JSON must be absolute.
- `slides.py` does `detect`, `sheet`, `crop`, `manifest`.
- `md2html.py` converts the summary Markdown to HTML that pastes cleanly into Docs.

Work folder: `~/Downloads/<talk-slug>-slides/` (the user can open it; the scratchpad gets wiped).

## Workflow

### 1. Open the video, pull the transcript, find the talk's range

```bash
$S/egob.sh '{"action":"open","url":"<youtube url>","name":"<talk> summary"}'
# -> {"space":12,"page":"p1","duration":1051,"w":1920,"h":1080,"title":...}
$S/egob.sh '{"action":"transcript","space":12,"page":"p1","out":"<work>/transcript_full.txt"}'
```

Most videos are one talk: the range is the whole video. A session recording (lightning
talks, a conference track) holds several. Then find the hand-overs in the transcript (host
lines like "next up", "take it away", "thank you for your talk", applause), grab a probe frame
on each side to confirm, and use that start/end for everything below. The `transcript` action
takes the same `from`/`to` (seconds) to write just that talk's lines.

### 2. Frame the slide

```bash
$S/egob.sh '{"action":"grab","space":12,"page":"p1","out":"<work>/probe","times":[<3–5 times across the range>]}'
```

Look at the probe frames. If the slide shares the frame with a speaker camera, an event banner
or a caption bar, measure the slide area as fractions `x,y,w,h` of the frame and pass it as
`--region` to every `slides.py` call. A moving speaker inside the measured area registers as
slide changes, which is why this matters. Full-screen slides: no region.

To measure: open a probe frame with Pillow, find the slide's edges (the rows/columns where the
light slide meets the dark layout), step a few pixels inside any border, divide by the frame
size, then crop a probe frame with that region and look at it. Examples: `0.227,0.015,0.765,0.766`
(slide right, speaker inset left); `0.026,0.061,0.75,0.75` (slide left, speaker right, banner below).

### 3. Scan the range

```bash
$S/egob.sh '{"action":"scan","space":12,"page":"p1","out":"<work>/scan","step":2,"from":<start>,"to":<end>}'
```

The scan seeks every 2 s and saves a small JPEG, at about 0.75–1 s per frame: a 20-minute talk
takes 8–10 minutes. In a main session, run it in the background. In a subagent (no background
notifications), split it into foreground calls of at most ~8 minutes each, using `from`/`to`
on consecutive chunks into the same `out` folder. `ads` > 0 in the result means an ad was
showing for some frames; rescan those times.

### 4. Find the slides and look at every one

```bash
python3 $S/slides.py detect <work>/scan --region <r> > <work>/segments.json
python3 $S/slides.py sheet <work>/scan <work>/segments.json <work>/sheet_ --region <r>
```

`detect` marks a change when the slide area differs from the previous sample by more than the
threshold (2.5 catches small builds), drops segments shorter than 4 s (transitions, embedded
video; listed on stderr), and suggests a `pick` time late in each segment, after builds have
finished.

Read every sheet image. Then decide, slide by slide:
- **Builds** (a new bullet, a second loop, an arrow appearing) are one slide. Keep the latest
  pick, and note "X added at m:ss" under the timestamp.
- **Overlays** like a big word over a faded earlier slide ("code is memory") are their own slide.
- **Quiz or reveal slides** (question, then the answer appears) are builds: one slide, answer
  frame, "answer revealed at m:ss".
- **Embedded video** (a demo recording) shows up as several short segments; keep one frame that
  shows the demo clearly.
- **Camera cutaways** (the room, the stage, the audience) are not slides; drop them.
- A slide missing from the sheets usually means the threshold was too high or it was shorter
  than `--min`; rerun `detect` with lower values around that time.

Write the final list (start time, frame time, short name) before grabbing.

### 5. Grab full-resolution frames and check them

```bash
$S/egob.sh '{"action":"grab","space":12,"page":"p1","out":"<work>/frames","times":[33,40,52]}'
python3 $S/slides.py crop <work>/frames/f_*.png --out <work>/slides --region <r>
```

`crop` names them `slide_01.jpg`… in the order given, so pass the files in slide order. Make a
quick contact sheet of the crops (or open them) and look at every one. Seeking lands on the
nearest decodable frame, so a time right at a slide change can show the neighbouring slide or a
half-finished build: regrab those a second or two earlier or later. The title slide often
finishes building late (its subtitle appears when the speaker reaches the joke).

### 6. Write the summary

Follow `references/summary-template.md`. Read the transcript next to the slide list: what is said
while each slide is up goes in "Spoken & Technical Content"; what is on the slide goes in
"Visual Slide Description" and "Recreated Slide Data". Save as `<work>/summary.md`.

**Updating an existing summary?** Export it first and treat it as a draft to check, not a
source. Keep its useful structure and wording, but re-derive every timestamp from your segments,
every number from the screenshots, and every quote from the transcript. Tell the user what you
corrected.

### 7. Put it in Google Docs

```bash
# new doc in the user's Drive:
$S/egob.sh '{"action":"doc","space":12,"title":"<Talk> — Knowledge Base"}'
# or an existing doc:
$S/egob.sh '{"action":"doc","space":12,"url":"<doc url>"}'
# -> {"page":"p2","url":...,"isMarkdownFile":false}
python3 $S/md2html.py <work>/summary.md > <work>/summary.html
$S/egob.sh '{"action":"paste","space":12,"page":"p2","html":"<work>/summary.html","md":"<work>/summary.md"}'
```

`paste` replaces the whole document body. On an existing doc, say so before you do it; version
history keeps the old text.

**A Markdown file opened in Docs cannot hold images** (title ends in `.md`, ".MD" badge next to
the title, `isMarkdownFile: true`). Docs drops pasted images there, embedded or linked, leaving
`![]()`. Tell the user and offer two ways out: they convert it (File → Save as Google Docs) and
send the new link, or you upload the JPEGs to a Drive folder next to the doc and make each
`slide_NN.jpg` in the Screenshot line a link to its Drive file (see Fallback below).

Then insert the screenshots. Each image goes on a new line under the slide's Screenshot line,
found by its `frame at M:SS` text, so those strings must be unique in the doc:

```bash
# slides.json: [{"anchor":"frame at 0:33","file":"<work>/slides/slide_01.jpg"}, ...]
python3 $S/slides.py manifest <work>/slides.json <work>/manifest.json --width 560
$S/egob.sh '{"action":"images","space":12,"page":"p2","manifest":"<work>/manifest.json"}'
```

Test with a one-item manifest first and look at it (placement, size), then run the rest
(~5 s per image; in the background from a main session, in foreground chunks from a subagent).
If it stops partway, start the next run from the first slide without an image. 560 px wide fits a bulleted line on a default page.

### 8. Verify, then close

```bash
$S/egob.sh '{"action":"export","space":12,"page":"p2","docId":"<id>","format":"html","out":"<work>/check.html"}'
$S/egob.sh '{"action":"export","space":12,"page":"p2","docId":"<id>","format":"md","out":"<work>/check.md"}'
```

- In `check.html`, split on `Slide N:` headings and confirm exactly one `<img` per slide section.
- Compare `check.md` with `summary.md` word by word, ignoring image lines and Markdown escapes;
  expect no differences beyond list numbering.
- Jump to two or three slides in the doc (find their `frame at` text) and screenshot them.

Then `{"action":"finish","space":12}`. Report: the doc link, the work folder, what you corrected
in any earlier version, and anything you could not check.

## Gotchas (each one cost time once)

- **Find box focus.** Cmd+F only opens Docs' find box when the document has focus. If a side
  panel (Gemini, comments) has it, the typed search text lands in the document. The `images`
  action checks for this and stops; if you drive Docs by hand, check
  `document.activeElement`'s aria-label starts with "Find in doc" before typing.
- **Undo after a mistake**: Cmd+Z in the doc, then export and diff against an earlier export to
  prove the doc is back to where it was.
- **Plain-text Markdown pastes literally** (`##`, `**`). Docs' "Paste from Markdown" menu item
  needs a browser extension. Paste HTML from `md2html.py` instead.
- **Image size**: give pasted `<img>` explicit width and height, or Docs inserts it at natural size
  and it runs off the page.
- **Canvas frames work on YouTube** (MSE blob video is not cross-origin tainted), at the full
  video resolution. No need to download the video. Downloading with yt-dlp needs the user's OK.
- **Transcript** comes from the "Show transcript" button in the description; auto-captions mangle
  names ("Graphbot" for Grok Bot). Take names from the slides.
- **Docs exports** (`/export?format=md|html|txt`) work through `page.fetch` because it carries the
  page's login. The Google Drive connector may be signed in to a different account and fail to
  see the user's files.

## Fallback: link screenshots from Drive

When images can't be embedded: in Drive, New → New folder next to the doc; open it; New → File
upload, and pass all JPEG paths to the file chooser (`page.waitForFileChooser()` before the click,
then `chooser.setFiles([...])`). Read each file's id from the folder's `[data-id]` elements, open
two of them by `https://drive.google.com/file/d/<id>/view` to confirm the mapping, and rewrite
each Screenshot line as `[slide_NN.jpg](https://drive.google.com/file/d/<id>/view) · [frame at …](…)`.
Add the folder link to the header. Files stay private unless the user shares them.
