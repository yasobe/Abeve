"""Make the narration for one film.

Usage:  python3 scripts/voice.py <film>
Reads   voice/<film>.json   {"voice": "...", "rate": "-5%", "lines": [{"id": "l1", "text": "..."}]}
Writes  public/voice/<film>/<id>.mp3 for every line, and
        public/voice/<film>/timing.json  {"<id>": {"ms": total, "words": [[text, startMs, endMs], ...]}}

DRAFT VOICE: this uses the free Microsoft Edge voice. Drafts only, never
publish a film with it. The final voice comes from Azure Speech (see CLAUDE.md).
"""
import asyncio
import json
import os
import ssl
import sys

import edge_tts.communicate as c

# The cloud session's network goes through a proxy with its own certificate.
CA = '/root/.ccr/ca-bundle.crt'
if os.path.exists(CA):
    c.SSL_CTX = ssl.create_default_context(cafile=CA)

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


async def say(text, voice, rate, out):
    com = c.Communicate(text, voice, rate=rate, boundary='WordBoundary',
                        proxy=os.environ.get('HTTPS_PROXY'))
    words = []
    with open(out, 'wb') as f:
        async for chunk in com.stream():
            if chunk['type'] == 'audio':
                f.write(chunk['data'])
            elif chunk['type'] == 'WordBoundary':
                start = chunk['offset'] / 10_000  # 100-ns units -> ms
                words.append([chunk['text'], round(start), round(start + chunk['duration'] / 10_000)])
    return words


def length_ms(path):
    import subprocess
    out = subprocess.check_output(['ffprobe', '-v', 'error', '-show_entries', 'format=duration',
                                   '-of', 'csv=p=0', path])
    return round(float(out) * 1000)


async def main(film):
    spec = json.load(open(os.path.join(HERE, 'voice', f'{film}.json')))
    out_dir = os.path.join(HERE, 'public', 'voice', film)
    os.makedirs(out_dir, exist_ok=True)
    timing = {}
    for line in spec['lines']:
        mp3 = os.path.join(out_dir, f"{line['id']}.mp3")
        words = await say(line['text'], spec['voice'], spec.get('rate', '+0%'), mp3)
        timing[line['id']] = {'ms': length_ms(mp3), 'words': words}
        print(f"{line['id']}: {timing[line['id']]['ms']} ms  {line['text']}")
    json.dump(timing, open(os.path.join(out_dir, 'timing.json'), 'w'), indent=1)


if __name__ == '__main__':
    asyncio.run(main(sys.argv[1]))
