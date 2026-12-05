# YouTube Slide Summary

An agent skill that turns a YouTube talk with slides (a keynote, a conference session, a lecture) into a slide-by-slide summary you can trust, written into a Google Doc. Every slide is there as a real screenshot, every timestamp is a link, every number is read off the slide, and every claim is checked against the transcript.

## Why

Summaries written from memory drift. The summary this skill was built to fix had timestamps 10 to 60 seconds off, 12 slides missing, a closing line nobody said, and rounded numbers. So the workflow is built around the video's actual frames.

## What it does

1. **Opens the video** in the browser and pulls the YouTube transcript. For a recording with several talks, it finds where the one you want starts and ends.
2. **Frames the slide.** If the slide shares the screen with a speaker camera or an event banner, it measures the slide area so the moving speaker doesn't count as a slide change.
3. **Scans the video** every 2 seconds, straight from the player. Nothing is downloaded.
4. **Finds every slide change**, makes contact sheets, and looks at each one: builds, reveals and demo clips become one slide each, and camera cutaways are dropped.
5. **Grabs a full-resolution frame** of each slide late in its run, after builds finish, and checks every crop.
6. **Writes the summary** from a template. Each slide gets its timestamp, a screenshot line, what is on the slide, any numbers as a table, and what was said while it was up.
7. **Puts it in Google Docs**, as a new doc or by replacing the body of one you name, then inserts each screenshot under its slide.
8. **Checks the doc**: exactly one image per slide, and the text matches the draft word for word.

You get the Doc link, plus a local folder (`~/Downloads/<talk>-slides/`) with the Markdown, the transcript and every screenshot.

## Requirements

- [ego lite](https://lite.ego.app/) and its `ego-browser` skill, with a profile signed in to YouTube and Google. The skill drives YouTube and Google Docs through that browser.
- Python 3 with Pillow (`pip install pillow`).
- A YouTube video whose slides are on screen. It works with full-screen slides and with event layouts that put the slide beside a speaker camera.

## Install

Claude Code:

```
/plugin marketplace add salismt/skills
/plugin install youtube-slide-summary@salismt-skills
```

Other agents (Codex, Cursor, OpenCode and others):

```bash
npx skills add salismt/youtube-slide-summary
```

Or copy `skills/youtube-slide-summary/` into `~/.claude/skills/`.

Then share a link and ask, for example: "Summarize this talk slide by slide with screenshots into a Google Doc", or "Add the slide screenshots to my existing summary doc and check it against the video".

## Limits

- Scanning takes about 0.75 to 1 second per sampled frame, so a 20-minute talk takes 8 to 10 minutes.
- A Google Doc that is really a Markdown file (`.md` in the title) cannot hold images. The skill says so and offers to link the screenshots from a Drive folder instead.
- Videos without slides (animations, interviews) have no slide changes to find. The scan still works for studying their frames, but the summary template assumes slides.
- Auto-generated captions misspell names, so names come from the slides.

## Structure

```text
skills/youtube-slide-summary/
├── SKILL.md                        the workflow, gotchas and the Drive fallback
├── references/summary-template.md  the summary's structure and content rules
└── scripts/
    ├── egob.sh, actions.mjs        browser actions: open, scan, grab, transcript, doc, paste, images, export, finish
    ├── slides.py                   detect slide changes, contact sheets, crops, image manifest
    └── md2html.py                  Markdown to HTML that pastes cleanly into Google Docs
```

## License

MIT
