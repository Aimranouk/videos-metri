#!/usr/bin/env python3
"""
Guion JSON -> vídeo vertical terminado (voces + render + mezcla).

Uso:  python3 tools/chisme.py guion.json salida.mp4

Guion:
{
  "title": "El vecino del 4ºB",          # banner fijo arriba
  "subtitle": "Parte 1",                 # opcional
  "mood": "atardecer" | "noche" | "manana",
  "handle": "@tucanal",                  # opcional, sale al final
  "lines": [
    {"who": "narrador", "text": "..."},
    {"who": "paco", "to": "lola", "mode": "whisper", "text": "...", "bubble": "SE CASA", "react": ["lola"]},
    {"who": "mari", "mode": "shout", "text": "...", "react": ["paco", "lola"]}
  ],
  "outro": "¿Tú qué habrías hecho?"
}
who: narrador | paco | lola | mari     mode: normal | whisper | shout
"""
import json, os, subprocess, sys, tempfile
import numpy as np, soundfile as sf

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TTS = os.environ.get("KOKORO_DIR", os.path.join(ROOT, "..", ".tts"))
SR = 48000
VOICES = {  # voice, speed, pitch
    "narrador": ("em_alex", 1.1, 1.0),
    "paco": ("em_santa", 1.15, 1.3),
    "lola": ("ef_dora", 1.15, 1.3),
    "mari": ("ef_dora", 1.2, 1.5),
    "toni": ("em_alex", 1.15, 1.35),
    "rosi": ("ef_dora", 1.1, 1.2),
    "pepe": ("em_santa", 1.05, 1.1),
    "carmen": ("ef_dora", 1.0, 1.05),
}


def say(k, text, who, mode, path):
    voice, speed, pitch = VOICES[who]
    if mode == "shout":
        speed *= 1.05
    s, sr = k.create(text, voice=voice, speed=speed, lang="es")
    raw = path + ".raw.wav"
    sf.write(raw, s, sr)
    af = []
    if pitch != 1.0:
        af.append(f"asetrate={sr}*{pitch},aresample={sr},atempo={1/pitch:.4f}")
    if mode == "whisper":
        af.append("highpass=f=350,treble=g=3,volume=0.9")
    if mode == "shout":
        af.append("volume=1.25,acompressor=threshold=0.2:ratio=3")
    af.append(f"aresample={SR}")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", raw, "-af", ",".join(af), "-ac", "1", path], check=True)
    out, _ = sf.read(path)
    # trim trailing silence so the pace stays tight
    nz = np.nonzero(np.abs(out) > 0.01)[0]
    if len(nz):
        out = out[: nz[-1] + int(0.06 * SR)]
    sf.write(path, out, SR)
    return out


CHAT_VOICES = {  # tipo de voz para los miembros del chat
    "mujer": ("ef_dora", 1.1, 1.0), "chica": ("ef_dora", 1.15, 1.15), "abuela": ("ef_dora", 0.95, 0.92),
    "hombre": ("em_santa", 1.05, 1.0), "chico": ("em_alex", 1.15, 1.12), "abuelo": ("em_santa", 0.95, 0.9),
    "bicho": ("em_alex", 1.2, 1.45),  # vocecita de criatura diminuta
}


def main(src, dst):
    from kokoro_onnx import Kokoro
    story = json.load(open(src))
    fmt = story.get("format", "palomas")
    if fmt == "chat":
        for m in story["members"]:
            VOICES[m["name"].lower()] = CHAT_VOICES.get(m.get("voz", "mujer"), CHAT_VOICES["mujer"])
    k = Kokoro(os.path.join(TTS, "kokoro-v1.0.onnx"), os.path.join(TTS, "voices-v1.0.bin"))
    work = tempfile.mkdtemp(prefix="chisme_")
    t, clips, lines = 0.35, [], []
    for i, l in enumerate(story["lines"]):
        who, mode = l["who"].lower() if fmt == "chat" and l["who"] != "narrador" else l["who"], l.get("mode", "normal")
        if who == "narrador":
            mode = "normal"
        if mode == "whisper" or (fmt == "chat" and who != "narrador"):
            t += 0.35 if fmt != "chat" else 0.55
        if mode == "shout":
            t += 0.15
        audio = say(k, l["text"], who, "normal" if mode == "deleted" else mode, os.path.join(work, f"{i}.wav"))
        dur = len(audio) / SR
        line = {"who": who, "mode": mode, "text": l["text"], "at": round(t, 3), "dur": round(dur, 3)}
        if l.get("to"):
            line["to"] = l["to"]
        if l.get("bubble"):
            line["bubble"] = {"text": l["bubble"], "over": l.get("bubbleOver") or l.get("to") or who}
        if l.get("react"):
            line["react"] = l["react"]
        lines.append(line)
        clips.append((t, audio))
        t += dur + 0.18
    outro_at = t + 0.2
    outro_audio = say(k, story["outro"], "narrador", "normal", os.path.join(work, "outro.wav"))
    clips.append((outro_at + 0.1, outro_audio))
    duration = round(outro_at + max(2.8, len(outro_audio) / SR + 1.2), 2)
    episode = {
        "title": story["title"], "subtitle": story.get("subtitle"), "mood": story.get("mood", "atardecer"),
        "handle": story.get("handle"), "cast": story.get("cast"), "set": story.get("set", "cable"), "barrio": story.get("barrio"), "lines": lines, "outro": {"text": story["outro"], "at": round(outro_at, 3)},
        "duration": duration,
    }
    if fmt == "chat":
        episode.update({"group": story.get("group", "Vecinos"), "theme": story.get("theme", "menta"), "members": story["members"]})
        for line in episode["lines"]:
            if line["who"] != "narrador":
                line["who"] = next(m["name"] for m in story["members"] if m["name"].lower() == line["who"])
    scene = "chat" if fmt == "chat" else "palomas"
    json.dump(episode, open(os.path.join(ROOT, f"examples/{scene}/episode.json"), "w"), ensure_ascii=False, indent=1)

    track = np.zeros(int(duration * SR) + SR)
    for at, a in clips:
        i = int(at * SR)
        track[i:i + len(a)] += a
    voices = os.path.join(work, "voices.wav")
    sf.write(voices, track[: int(duration * SR)], SR)

    print(f"episodio: {len(lines)} frases, {duration}s — renderizando…", flush=True)
    subprocess.run(["pnpm", "render", scene], cwd=ROOT, check=True)
    video = os.path.join(ROOT, f"out/{scene}.mp4")
    fc = ("[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.6,asplit=2[v1][v2];"
          "[0:a]aformat=sample_rates=48000:channel_layouts=stereo[bg];"
          "[bg][v1]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[duck];"
          "[duck][v2]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", video, "-i", voices, "-filter_complex", fc, "-map", "0:v", "-map", "[a]",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", dst], check=True)
    print("listo →", dst)


def solo_voces(src, out_dir):
    """Para escenas hechas a mano: genera voices.wav y timings.json (at/dur por frase) sin renderizar."""
    from kokoro_onnx import Kokoro
    story = json.load(open(src))
    for name, v in story.get("voces", {}).items():  # {"nombre": "mujer|chica|abuela|hombre|chico|abuelo"}
        VOICES[name.lower()] = CHAT_VOICES.get(v, CHAT_VOICES["mujer"])
    k = Kokoro(os.path.join(TTS, "kokoro-v1.0.onnx"), os.path.join(TTS, "voices-v1.0.bin"))
    os.makedirs(out_dir, exist_ok=True)
    t, clips, lines = story.get("start", 0.4), [], []
    for i, l in enumerate(story["lines"]):
        t += l.get("pausa", 0)
        a = say(k, l["text"], l["who"].lower(), l.get("mode", "normal"), os.path.join(out_dir, f"v{i}.wav"))
        lines.append({**l, "at": round(t, 3), "dur": round(len(a) / SR, 3)})
        clips.append((t, a)); t += len(a) / SR + l.get("gap", 0.2)
    dur = round(t + story.get("cola", 2.5), 2)
    track = np.zeros(int(dur * SR) + SR)
    for at, a in clips:
        track[int(at * SR):int(at * SR) + len(a)] += a
    sf.write(os.path.join(out_dir, "voices.wav"), track[: int(dur * SR)], SR)
    json.dump({"duration": dur, "lines": lines}, open(os.path.join(out_dir, "timings.json"), "w"), ensure_ascii=False, indent=1)
    print("timings →", os.path.join(out_dir, "timings.json"), "duración", dur)


def mezcla(video, voices, dst):
    fc = ("[1:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=1.6,asplit=2[v1][v2];"
          "[0:a]aformat=sample_rates=48000:channel_layouts=stereo[bg];"
          "[bg][v1]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[duck];"
          "[duck][v2]amix=inputs=2:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[a]")
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", video, "-i", voices, "-filter_complex", fc, "-map", "0:v", "-map", "[a]",
                    "-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", dst], check=True)
    print("listo →", dst)


if __name__ == "__main__":
    if len(sys.argv) == 4 and sys.argv[1] == "--solo-voces":
        solo_voces(sys.argv[2], sys.argv[3])
    elif len(sys.argv) == 5 and sys.argv[1] == "--mezcla":
        mezcla(sys.argv[2], sys.argv[3], sys.argv[4])
    elif len(sys.argv) == 3:
        main(sys.argv[1], sys.argv[2])
    else:
        sys.exit(__doc__ + "\n  python3 tools/chisme.py --solo-voces guion.json carpeta/\n  python3 tools/chisme.py --mezcla video.mp4 voices.wav salida.mp4")
