# manual-requests — Veo jobs from Raj's manual Studio (Oliareen)

The PC studio engine (`studio_manual.py`) drops one request per Veo picture or clip here: `m<id>.json` plus its frame
pictures (`m<id>-start.jpg`, `m<id>-end.jpg` for a clip, `m<id>-ref.jpg` for a cast face). The Flow desk (Claude in the
owner's Chrome) works them **slowly**: Oliareen Flow project only, 1-2 at a time, no page JavaScript, about 10 an hour
(reelovio rule - another detection = permanent block).

- `kind: "pic"`  -> a Flow image (9:16) from `prompt` (+ `reference` for the face). Save it as the `result` path (.jpg/.png).
- `kind: "clip"` -> Flow "Frames to video" (Veo, 8 s, 9:16): `start_frame` first, `end_frame` last (it is the first frame of the
  next clip, so the 4 clips run into each other); `prompt` says the motion. Save the mp4 as the `result` path.
- Results go to `..\manual-results\m<id>.<ext>`; the engine uploads them to the ERP within a minute and moves the request to
  `..\manual-done\`. Oldest first. A dev test writes to `manual-requests-dev` - never work those.
