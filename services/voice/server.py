"""
AD NEXUS voice service (SPEC 5.4): speaks AD Intelligence's text with Kokoro, an open-weight neural voice.

It runs next to Ollama on the AI workstation and is reached only by the Next.js server, never by the browser.
Nothing it is given is logged or stored.

    python server.py                         # http://127.0.0.1:8880, models in ./models
    python server.py --host 0.0.0.0          # listen on the LAN (the workstation)

GET  /health  -> {"ok": true, "voices": [...]}
POST /speak   {"text": "...", "voice": "am_michael", "speed": 1.0}  -> audio/wav
"""

import argparse
import io
import json
import re
import threading
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import numpy as np
from kokoro_onnx import Kokoro

MAX_CHARS = 600  # one or two sentences at a time; the app sends answers sentence by sentence
DEFAULT_VOICE = "am_michael"
LANG = "en-us"
PRONUNCIATIONS = Path(__file__).parent / "pronunciations.json"

kokoro: Kokoro
voices: list[str] = []
lock = threading.Lock()  # one synthesis at a time keeps memory flat and requests in order


# Sound-spelling chart for pronunciations.json: letter groups (longest first) and the voice's phonemes for them.
SOUNDS = {
    "eye": "aɪ", "igh": "aɪ", "tch": "tʃ",
    "ai": "aɪ", "ay": "eɪ", "ee": "iː", "ea": "iː", "oo": "uː", "ow": "aʊ", "oy": "ɔɪ", "aw": "ɔː", "aa": "ɑː",
    "ah": "ɑː", "ar": "ɑːɹ", "er": "ɜːɹ", "uh": "ʌ", "oh": "oʊ", "uu": "uː", "ii": "iː",
    "ch": "tʃ", "sh": "ʃ", "zh": "ʒ", "th": "θ", "dh": "d", "ng": "ŋ", "ph": "f",
    "a": "ʌ", "e": "ɛ", "i": "ɪ", "o": "oʊ", "u": "ʌ",
    "j": "dʒ", "y": "j", "r": "ɹ", "g": "ɡ", "c": "k", "q": "k", "x": "ks",
    **{c: c for c in "bdfhklmnpstvwz"},
}
VOWELS = set("ʌɛɪɑɔəaeiouʊɜ")
SOUND_KEYS = sorted(SOUNDS, key=len, reverse=True)


def sounds_to_phonemes(spelling: str) -> tuple[str, str]:
    """
    "JEE-va-moo-goon-dun" -> phonemes. Hyphens split syllables, spaces split words, a syllable in CAPITALS is
    stressed (the first one if none is). A letter written three or more times counts as two ("DHEEE" is "DHEE",
    "muuu" is "muu", said "moo"), and a doubled h is one ("shh" is "sh"). Stress on a syllable without a vowel ("TH")
    moves to the next vowel. Returns the phonemes and any letters the chart doesn't know.
    """
    words, unknown = [], ""
    for word in spelling.split():
        syllables = [s for s in word.split("-") if s]
        stressed = [s.isupper() for s in syllables]
        if not any(stressed) and syllables:
            stressed[0] = True
        out, carry = "", False
        for syl, stress in zip(syllables, stressed):
            stress = stress or carry
            s, ph = re.sub(r"h{2,}", "h", re.sub(r"(.)\1{2,}", r"\1\1", syl.lower())), ""
            while s:
                key = next((k for k in SOUND_KEYS if s.startswith(k)), None)
                if key is None:
                    unknown += s[0]
                    s = s[1:]
                    continue
                sound = SOUNDS[key]
                if stress and sound[0] in VOWELS and "ˈ" not in ph:
                    sound = "ˈ" + sound
                elif not stress and key == "a":
                    sound = "ə"  # an unstressed "a" is the relaxed "uh" in "about"
                ph += sound
                s = s[len(key):]
            carry = stress and "ˈ" not in ph  # a stressed syllable with no vowel hands its stress on
            out += ph
        words.append(out)
    return " ".join(words), unknown


class Lexicon:
    """
    How to say words the English voice gets wrong, mostly Indian names, in pronunciations.json as plain sound-spellings:
    {"Jeevamugunthan": "JEE-va-moo-goon-dun"}. Re-read whenever the file changes, so it can be edited while running.
    """

    def __init__(self, path: Path):
        self.path = path
        self.mtime = None
        self.words: dict[str, str] = {}
        self.pattern: re.Pattern | None = None

    def current(self):
        try:
            mtime = self.path.stat().st_mtime
        except OSError:
            self.words, self.pattern, self.mtime = {}, None, None
            return self
        if mtime != self.mtime:
            self.mtime = mtime
            try:
                raw = json.loads(self.path.read_text(encoding="utf-8"))
                spelled = {k.strip(): v.strip() for k, v in raw.items() if not k.startswith("_") and k.strip() and v.strip()}
            except (ValueError, AttributeError):
                print(f"{self.path.name} is not valid; names are said as spelled", flush=True)
                spelled = {}
            entries = {}
            for name, spelling in spelled.items():
                entries[name.lower()], unknown = sounds_to_phonemes(spelling)
                if unknown:
                    print(f'{self.path.name}: "{name}" uses letters the chart doesn\'t know: {unknown}', flush=True)
            self.words = entries
            names = sorted(entries, key=len, reverse=True)
            self.pattern = re.compile(r"\b(" + "|".join(map(re.escape, names)) + r")\b", re.IGNORECASE) if names else None
        return self

    def phonemes(self, text: str) -> str | None:
        """The whole text as phonemes with the listed words replaced, or None when none of them appear."""
        if not self.pattern or not self.pattern.search(text):
            return None
        out = []
        for i, part in enumerate(self.pattern.split(text)):
            if i % 2:
                out.append(self.words[part.lower()])
            elif re.search(r"\w", part):
                out.append(kokoro.tokenizer.phonemize(part, LANG))
            elif part.strip():
                out.append(part.strip())
        return " ".join(out)


lexicon = Lexicon(PRONUNCIATIONS)


def synthesize(text: str, voice: str, speed: float):
    ph = lexicon.current().phonemes(text)
    if ph is None:
        return kokoro.create(text, voice=voice, speed=speed, lang=LANG)
    return kokoro.create(ph, voice=voice, speed=speed, lang=LANG, is_phonemes=True)


def wav_bytes(samples: np.ndarray, rate: int) -> bytes:
    pcm = (np.clip(samples, -1.0, 1.0) * 32767).astype("<i2").tobytes()
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(pcm)
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):  # no request logs: the text is visitor conversation
        pass

    def reply(self, status: int, body: bytes, kind: str):
        self.send_response(status)
        self.send_header("content-type", kind)
        self.send_header("content-length", str(len(body)))
        self.send_header("cache-control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def error(self, status: int, message: str):
        self.reply(status, json.dumps({"error": message}).encode(), "application/json")

    def do_GET(self):
        if self.path != "/health":
            return self.error(404, "not found")
        self.reply(200, json.dumps({"ok": True, "voices": voices}).encode(), "application/json")

    def do_POST(self):
        if self.path != "/speak":
            return self.error(404, "not found")
        try:
            length = int(self.headers.get("content-length", "0"))
            if length > 8192:
                return self.error(413, "too long")
            body = json.loads(self.rfile.read(length) or b"{}")
            text = str(body.get("text", "")).strip()
            voice = str(body.get("voice") or DEFAULT_VOICE)
            speed = float(body.get("speed") or 1.0)
        except (ValueError, TypeError):
            return self.error(400, "unreadable request")
        if not text or len(text) > MAX_CHARS:
            return self.error(400, f"text must be 1-{MAX_CHARS} characters")
        if voice not in voices:
            return self.error(400, "unknown voice")
        speed = min(max(speed, 0.7), 1.3)
        try:
            with lock:
                samples, rate = synthesize(text, voice, speed)
        except Exception:
            return self.error(500, "synthesis failed")
        self.reply(200, wav_bytes(samples, rate), "audio/wav")


def main():
    global kokoro, voices
    here = Path(__file__).parent
    ap = argparse.ArgumentParser(description="AD NEXUS voice service (Kokoro)")
    ap.add_argument("--host", default="127.0.0.1")
    ap.add_argument("--port", type=int, default=8880)
    ap.add_argument("--model", default=str(here / "models" / "kokoro-v1.0.onnx"))
    ap.add_argument("--voices", default=str(here / "models" / "voices-v1.0.bin"))
    args = ap.parse_args()

    kokoro = Kokoro(args.model, args.voices)
    voices = sorted(kokoro.get_voices())
    with lock:
        kokoro.create("Ready.", voice=DEFAULT_VOICE, lang="en-us")  # warm up, so the first visitor isn't kept waiting
    print(f"AD NEXUS voice service on http://{args.host}:{args.port} ({len(voices)} voices)", flush=True)
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()


if __name__ == "__main__":
    main()
