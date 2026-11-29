# raj-manual — what Raj makes by hand in the Studio's manual mode

Raj (Oliareen's marketer) uses the Content desk Studio in **ম্যানুয়াল** mode (ERP stage studiomanual-1, 29 Nov 2026).
He writes the story, makes every picture and clip himself and picks the picture source each time. Every picture, clip and
complete video he makes is copied here by the PC studio engine (`G:\bendar-brand\bizdesk\studio\studio_manual.py`).

## Layout

```
raj-manual/
  README.md                         this file
  INDEX.md                          one line per copied file (when, folder, file, step, scene, source), newest at the bottom
  <YYYY-MM-DD>-p<project>-<title>/  one folder per manual video (date = the day he started it)
    meta.json                       everything about it (see below)
    picture-scene<N>-<source>-m<id>.jpg   every picture he made for scene N (source = chatgpt / gemini / veo / library)
    clip<N>-<source>-m<id>.mp4      every clip he made for frame N (source = veo / still)
    final-v<V>.mp4                  each complete video version
  _dev/                             the same for the dev ERP's demo data (test runs) - ignore for style
```

`meta.json`: `items` = every scene text, picture and clip in the order he made them, with `source`, `his_prompt` (his note),
`text` (scene text), `frame` (the frame 1-4 he put a picture in; null = not used), `saved_to_library`, `en_prompt` (the English
prompt the engine wrote from his scene), `from_scene_text`, `start_picture` / `end_picture` (a clip's continuity frames) and
`his_earlier_versions` (what a scene said before he changed it). `finals` = each joined video, his edit feedback, and
`final_picks` (the scenes, frame pictures and clips that version was made from).

## How the Oliareen desk / automation should use this

These are **style references, not content**. The owner's rule: what Raj makes by hand is NOT pushed into automation as it is.
The automatic system should adapt to his choices gradually:

1. **Read, never copy.** When the Oliareen desk plans a video (bizvideo.py, the Studio's automatic mode, the night clip desk),
   it may read the newest 5-10 folders here to learn his taste: which scenes he keeps vs rewrites, the words he uses, the
   picture framings and rooms he places in frames, which source he picks for what, and what he asks to change in the edit.
2. **Learn from his choices, weighted by what he kept.** A picture in a frame (`frame` not null) or saved to his library, a
   scene he did not rewrite, and anything in `final_picks` counts as "he liked this". Pictures he made but never placed, and
   scenes he rewrote (`his_earlier_versions`), count as "not this".
3. **Write lessons, not files.** Turn a pattern into a short lesson line (e.g. "Raj keeps close shots of hands with the product;
   rewrites hooks that start with a question") for LESSONS-oliareen.md through the normal learn loop (viral_learn) - with the
   owner's locked rules always winning. Never re-use his pictures or clips in another video, never post them, never move them
   out of this folder.
4. **Brand fence.** Oliareen only. Nothing here goes to Costareen or the Brand desk.
5. **Do not wire automation to auto-copy these.** No script should import a file from here into a plan; a person (or a
   learning step that writes lessons) reads them.
