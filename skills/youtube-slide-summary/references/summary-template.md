# Summary template

The structure of the finished summary. It was refined on a 17-minute conference talk
("All Code Is Slop (Except Mine)", 39 slides); adapt section names to the talk, but keep the
per-slide block, because the image-insertion step finds each slide by its
`frame at m:ss` link text.

Write it as Markdown first (`summary.md`). `scripts/md2html.py` turns it into HTML for Docs.
Use 2-space indents for nested bullets; the converter depends on it.

```markdown
# <Talk title> — Knowledge Base

* **Speaker:** <name> (<handle>), <role, org as shown on the title slide>
* **Event:** <event, as shown on screen or in the video description>
* **Source Video:** [<url>](<url>) (Duration: `<m:ss>`)
* **Purpose of Document:** <one sentence: what a reader gets from this doc>
* **Verification:** Every slide, timestamp and on-screen number below was checked against the video (a frame every <N> seconds) and the YouTube transcript. Screenshots: <count> full-resolution frames.

---

## Executive Summary & Core Thesis

1. **<Idea>:** <2–3 sentences, in the speaker's terms, with the key number if there is one>
2. ...

---

## Slide-by-Slide Deep Dive

> Each slide has a **Timestamp** (when it first appears), a **Screenshot** line (the image sits directly below it), a **Visual Slide Description**, recreated data where useful, and the **Spoken & Technical Content** checked against the transcript.

---

### Phase 1: <section name — group slides by the talk's own arc, 3–6 phases>

#### Slide 1: <Short name> — "<the slide's own title text, exact>"

* **Timestamp:** `00:MM:SS` | [Jump to Frame](https://youtu.be/<ID>?t=<start seconds>)
* **Screenshot:** `slide_01.jpg` · [frame at M:SS](https://youtu.be/<ID>?t=<frame seconds>)
* **Visual Slide Description:** <what is literally on screen: title text, chart type, labels, cartoon, colours that carry meaning>
* **Recreated Slide Data:** <only when the slide has numbers: a Markdown table with every value read off the slide>
* **Spoken & Technical Content:**
  * <what the speaker says while this slide is up, from the transcript, paraphrased tightly>
  * <a direct quote only when the exact wording matters>

---

## <Optional synthesis sections that earn their place, e.g. Anti-Pattern Matrix, Ruleset to copy, Glossary>

---

## Appendix: Screenshot frame times

<the list of frame times (seconds) used for slide_01…slide_NN and the --region, so the
screenshots can be regenerated. Don't add a video-download command; downloading needs the
user's OK.>
```

For one talk inside a longer recording, write the Source Video line as
`(Video: 68:28; this talk runs 19:30–23:45)`, and keep timestamps as positions in the video so
the links jump to the right place.

## Rules for the content

- **The screenshot is the source of truth for what is on the slide; the transcript is the source of truth for what was said.** When they disagree (e.g. speaker says "about once a day", slide shows a 25–28 h median), give both and say which is which.
- **Read numbers off the slide, digit by digit.** Charts, tables and axis labels go into Markdown tables. Never round or estimate a value the slide prints.
- **Exact slide titles in quotes**, including the speaker's casing ("ok so what", "all code is slop (except yours)").
- **Timestamp = when the slide first appears; frame = when the screenshot was taken** (late in the slide, after builds finish). Both are links.
- **Include every distinct slide**, including jokes, cartoons and section cards; mark them as such in one line rather than dropping them.
- **No invented context.** If a name, company or claim is not on screen or in the transcript, leave it out. Pixelated or cut-off text: say so.
- Run the `no-ai-slop` rules on the prose if that skill is available.
