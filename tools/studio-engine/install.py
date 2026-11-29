"""studiomanual-1: put the manual-mode engine onto the owner's PC studio engine (run once, on the owner's PC; safe to run again).

    python tools/studio-engine/install.py            # dry run: says what it would change
    python tools/studio-engine/install.py --apply    # does it

1. copies studio_manual.py next to G:/bendar-brand/bizdesk/studio/studio_run.py
2. two hooks in studio_run.py (backup studio_run.py.bak-studiomanual1 first):
   - light_lane(): after the step-by-step pass, studio_manual.light_pass (returns at once on a database without migration 193,
     so the LIVE queue is untouched until 193 is released there)
   - run_job(): a 'render' job with detail.manual -> studio_manual.make_video (else studio_steps.make_video as before)
3. writes G:/oliareen-brand/raj-manual/README.md (+ INDEX.md header) and the Flow desk note
   G:/ai-flow-inbox/oliareen/manual-requests/README.md, only when they are missing.
"""
import shutil, sys
from pathlib import Path

HERE = Path(__file__).parent
ENGINE = Path(r'G:\bendar-brand\bizdesk\studio')
RAJ = Path(r'G:\oliareen-brand\raj-manual')
FLOWQ = Path(r'G:\ai-flow-inbox\oliareen\manual-requests')
APPLY = '--apply' in sys.argv

HOOK1_OLD = """        for _ in range(3):
            if not studio_steps.light_pass(me, brand, biz):
                break
"""
HOOK1_NEW = HOOK1_OLD + """        try:   # studiomanual-1: the manual mode (a database without migration 193 has no table: nothing happens)
            import studio_manual
            studio_manual.light_pass(me, brand, biz)
        except Exception:
            log('manual lane:', traceback.format_exc()[-800:])
"""
HOOK2_OLD = "        pid, note, dropped = studio_steps.make_video(sys.modules[__name__], brand, biz, job, ver, lane, locked)\n"
HOOK2_NEW = """        if (job.get('detail') or {}).get('manual'):   # studiomanual-1: his 4 clips joined
            import studio_manual
            pid, note, dropped = studio_manual.make_video(sys.modules[__name__], brand, biz, job, ver, lane, locked)
        else:
            pid, note, dropped = studio_steps.make_video(sys.modules[__name__], brand, biz, job, ver, lane, locked)
"""


def say(*a):
    print(('' if APPLY else '[dry] ') + ' '.join(str(x) for x in a))


def main():
    run = ENGINE / 'studio_run.py'
    src = run.read_text(encoding='utf-8')
    out = src
    if 'studio_manual.light_pass' not in out:
        if HOOK1_OLD not in out:
            raise SystemExit('studio_run.py light_lane changed: hook 1 not placed, nothing done')
        out = out.replace(HOOK1_OLD, HOOK1_NEW, 1)
        say('hook 1 (light lane) placed')
    if 'studio_manual.make_video' not in out:
        if HOOK2_OLD not in out:
            raise SystemExit('studio_run.py run_job changed: hook 2 not placed, nothing done')
        out = out.replace(HOOK2_OLD, HOOK2_NEW, 1)
        say('hook 2 (render) placed')
    if APPLY:
        if out != src:
            bak = ENGINE / 'studio_run.py.bak-studiomanual1'
            if not bak.exists():
                shutil.copyfile(run, bak)
            run.write_text(out, encoding='utf-8')
        shutil.copyfile(HERE / 'studio_manual.py', ENGINE / 'studio_manual.py')
    say('studio_manual.py ->', ENGINE)
    for dst, name in ((RAJ / 'README.md', 'raj-manual-README.md'), (FLOWQ / 'README.md', 'flow-manual-README.md')):
        if dst.exists():
            say('kept', dst)
            continue
        say('write', dst)
        if APPLY:
            dst.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(HERE / name, dst)
    idx = RAJ / 'INDEX.md'
    if not idx.exists():
        say('write', idx)
        if APPLY:
            idx.write_text('# Raj manual-mode files (newest at the bottom; read README.md first)\n\n| when | project folder | file | step | scene | source |\n|---|---|---|---|---|---|\n', encoding='utf-8')


if __name__ == '__main__':
    main()
