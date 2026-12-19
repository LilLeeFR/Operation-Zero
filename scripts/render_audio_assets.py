#!/usr/bin/env python3
"""Render original Operation Zero soundtrack loops with the MIT-licensed FluidR3 GM soundfont.

The MIDI arrangements are original to Operation Zero. The render workflow installs
FluidR3_GM.sf2 from Debian's fluid-soundfont-gm package and keeps that soundfont
out of the shipped game. The resulting MP3s and MIDI source are distributed with
the FluidR3 MIT notice in assets/audio/music/LICENSE.txt.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import shutil
import subprocess
import tempfile
from pathlib import Path

import mido

ROOT = Path(__file__).resolve().parents[1]
SOURCE_DIR = ROOT / "assets" / "audio" / "source"
MUSIC_DIR = ROOT / "assets" / "audio" / "music"
TICKS = 480
BARS = 32


def add_note(notes, bar, beat, duration, pitch, velocity=72):
    start = round((bar * 4 + beat) * TICKS)
    end = round((bar * 4 + beat + duration) * TICKS)
    notes.append((start, end, int(pitch), max(1, min(127, int(velocity)))))


def add_chord(notes, bar, pitches, duration=4, velocity=48, beat=0):
    for pitch in pitches:
        add_note(notes, bar, beat, duration, pitch, velocity)


def build_track(name, program, channel, notes):
    track = mido.MidiTrack()
    track.append(mido.MetaMessage("track_name", name=name, time=0))
    events = []
    if program is not None:
        events.append((0, 0, mido.Message("program_change", channel=channel, program=program)))
    for start, end, pitch, velocity in notes:
        events.append((start, 2, mido.Message("note_on", channel=channel, note=pitch, velocity=velocity)))
        events.append((end, 1, mido.Message("note_off", channel=channel, note=pitch, velocity=0)))
    events.sort(key=lambda item: (item[0], item[1]))
    last_tick = 0
    for tick, _, message in events:
        track.append(message.copy(time=tick - last_tick))
        last_tick = tick
    track.append(mido.MetaMessage("end_of_track", time=TICKS))
    return track


def percussion_notes(style):
    notes = []
    for bar in range(BARS):
        if style == "menu":
            add_note(notes, bar, 0, .16, 36, 38)
            add_note(notes, bar, 2, .16, 36, 28)
            add_note(notes, bar, 3, .18, 38, 30)
            for beat in (.5, 1.5, 2.5, 3.5):
                add_note(notes, bar, beat, .08, 42, 18)
            if bar in (0, 16):
                add_note(notes, bar, 0, .5, 49, 24)
        elif style == "combat":
            add_note(notes, bar, 0, .18, 36, 112)
            add_note(notes, bar, 2, .18, 36, 98)
            add_note(notes, bar, 1, .16, 38, 92)
            add_note(notes, bar, 3, .16, 38, 98)
            for beat in (0, .5, 1, 1.5, 2, 2.5, 3, 3.5):
                add_note(notes, bar, beat, .07, 42, 52 if beat % 1 else 42)
            if bar in (0, 8, 16, 24):
                add_note(notes, bar, 0, .7, 49, 92)
        else:
            add_note(notes, bar, 0, .22, 36, 48)
            add_note(notes, bar, 2, .2, 43, 42)
            if bar % 2 == 1:
                add_note(notes, bar, 3, .25, 38, 32)
            if bar in (0, 8, 16, 24):
                add_note(notes, bar, 0, 1.0, 57, 30)
    return notes


def menu_song():
    progression = [
        (38, [62, 65, 69]), (34, [58, 62, 65]), (29, [53, 57, 60]), (36, [60, 64, 67]),
        (31, [55, 58, 62]), (38, [62, 65, 69]), (33, [57, 61, 64, 67]), (33, [57, 61, 64, 67]),
    ]
    pad, strings, piano, bass, bell = [], [], [], [], []
    motif = [74, 69, 72, 77, 76, 72, 69, 65, 74, 69, 72, 77, 81, 79, 77, 72]
    arp_index = 0
    for bar in range(BARS):
        root, chord = progression[bar % len(progression)]
        add_chord(pad, bar, [p + 12 for p in chord], 4, 34)
        add_chord(strings, bar, chord, 3.7, 42, .05)
        add_chord(strings, bar, [p + 12 for p in chord], 1.4, 26, 2.0)
        add_note(bass, bar, 0, 2.0, root, 54)
        add_note(bass, bar, 2, 1.8, root + 7, 46)
        arp = [chord[0] + 12, chord[2] + 12, chord[1] + 12, chord[-1] + 12]
        for step in range(8):
            add_note(piano, bar, step * .5, .38, arp[step % len(arp)], 38 + (step % 2) * 5)
        if bar % 2 == 0:
            for step in range(2):
                pitch = motif[(arp_index + step) % len(motif)]
                add_note(bell, bar, step * 2, 1.35, pitch, 34)
            arp_index += 1
    return 90, [
        ("Atmospheric Warm Pad", 89, 0, pad),
        ("Sustained Strings", 48, 1, strings),
        ("Piano Ostinato", 0, 2, piano),
        ("Low Bass", 32, 3, bass),
        ("Distant Bell Motif", 10, 4, bell),
        ("Soft Percussion", None, 9, percussion_notes("menu")),
    ]


def combat_song():
    progression = [
        (41, [53, 56, 60]), (37, [49, 53, 56]), (32, [44, 48, 51]), (39, [51, 55, 58]),
        (34, [46, 49, 53]), (36, [48, 52, 55, 58]), (41, [53, 56, 60]), (39, [51, 55, 58]),
    ]
    strings, brass, bass, lead, piano = [], [], [], [], []
    lead_pattern = [72, 75, 77, 80, 79, 77, 75, 72, 70, 72, 75, 79, 77, 75, 72, 70]
    for bar in range(BARS):
        root, chord = progression[bar % len(progression)]
        for beat in (0, 2):
            add_chord(strings, bar, [p + 12 for p in chord], .72, 82, beat)
            add_chord(piano, bar, chord, .42, 48, beat)
        if bar % 4 == 0:
            add_chord(brass, bar, [p + 12 for p in chord], 1.35, 86, 0)
            add_chord(brass, bar, [p + 12 for p in chord], .7, 72, 2.5)
        for step in range(8):
            pitch = root + (12 if step % 4 == 2 else 0) + (7 if step % 2 else 0)
            add_note(bass, bar, step * .5, .43, pitch, 78)
            lead_pitch = lead_pattern[(bar * 2 + step) % len(lead_pattern)]
            add_note(lead, bar, step * .5, .34, lead_pitch, 58 + (step % 4 == 0) * 10)
    return 128, [
        ("Driving String Ostinato", 48, 0, strings),
        ("Brass Accents", 61, 1, brass),
        ("Pulsing Synth Bass", 38, 2, bass),
        ("Focused Lead Synth", 81, 3, lead),
        ("Percussive Piano", 0, 4, piano),
        ("Cinematic Combat Drums", None, 9, percussion_notes("combat")),
    ]


def zombies_song():
    progression = [
        (36, [60, 63, 67]), (32, [56, 60, 63]), (39, [63, 67, 70]), (34, [58, 62, 65]),
        (29, [53, 56, 60]), (31, [55, 59, 62]), (36, [60, 63, 67]), (31, [55, 59, 62]),
    ]
    choir, strings, pad, bass, bell = [], [], [], [], []
    motif = [72, 71, 67, 63, 65, 63, 59, 60, 72, 71, 67, 63, 60, 59, 55, 60]
    for bar in range(BARS):
        root, chord = progression[bar % len(progression)]
        add_chord(choir, bar, [p + 12 for p in chord], 3.9, 40)
        add_chord(pad, bar, [p + 19 for p in chord], 4, 26)
        add_note(strings, bar, 0, 3.8, root - 12, 48)
        add_note(strings, bar, 0, 3.8, root - 5, 36)
        add_note(bass, bar, 0, 3.6, root - 12, 55)
        if bar % 4 == 0:
            add_note(bell, bar, 0, 1.5, motif[(bar // 2) % len(motif)], 32)
            add_note(bell, bar, 2.5, 1.0, motif[(bar // 2 + 3) % len(motif)], 28)
    return 84, [
        ("Distant Choir", 52, 0, choir),
        ("Low Suspense Strings", 48, 1, strings),
        ("Cold Atmospheric Pad", 89, 2, pad),
        ("Deep Drone Bass", 43, 3, bass),
        ("Sparse Broken Bell", 10, 4, bell),
        ("Distant Horror Percussion", None, 9, percussion_notes("zombies")),
    ]


SONGS = {
    "menu-theme": ("OPERATION ZERO — MAIN MENU", "menu", "A restrained, atmospheric D-minor theme for headquarters and menus.", menu_song),
    "combat-theme": ("OPERATION ZERO — COMBAT", "combat", "A driving F-minor orchestral-electronic loop for standard matches.", combat_song),
    "zombies-theme": ("OPERATION ZERO — QUARANTINE", "zombies", "A slow C-minor choir, strings and bell score for Zombies survival.", zombies_song),
}


def write_song(stem, bpm, tracks):
    midi = mido.MidiFile(type=1, ticks_per_beat=TICKS)
    conductor = mido.MidiTrack()
    conductor.append(mido.MetaMessage("track_name", name="Tempo and Meter", time=0))
    conductor.append(mido.MetaMessage("set_tempo", tempo=mido.bpm2tempo(bpm), time=0))
    conductor.append(mido.MetaMessage("time_signature", numerator=4, denominator=4, time=0))
    conductor.append(mido.MetaMessage("end_of_track", time=1))
    midi.tracks.append(conductor)
    for name, program, channel, notes in tracks:
        midi.tracks.append(build_track(name, program, channel, notes))
    source_path = SOURCE_DIR / f"{stem}.mid"
    midi.save(source_path)
    return source_path


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--soundfont", default="/usr/share/sounds/sf2/FluidR3_GM.sf2")
    parser.add_argument("--midi-only", action="store_true", help="Generate original MIDI sources without rendering audio.")
    args = parser.parse_args()

    SOURCE_DIR.mkdir(parents=True, exist_ok=True)
    MUSIC_DIR.mkdir(parents=True, exist_ok=True)
    manifest = {"version": 1, "license": "MIT", "soundfont": "FluidR3_GM.sf2 (MIT; Frank Wen)", "tracks": []}
    render_enabled = not args.midi_only
    if render_enabled:
        if not Path(args.soundfont).is_file():
            raise SystemExit(f"SoundFont not found: {args.soundfont}")
        if not shutil.which("fluidsynth") or not shutil.which("ffmpeg"):
            raise SystemExit("fluidsynth and ffmpeg are required to render soundtrack assets.")

    for stem, (title, scene, description, composer_fn) in SONGS.items():
        bpm, tracks = composer_fn()
        midi_path = write_song(stem, bpm, tracks)
        item = {
            "id": stem,
            "title": title,
            "scene": scene,
            "description": description,
            "bpm": bpm,
            "bars": BARS,
            "sourceMidi": str(midi_path.relative_to(ROOT)).replace("\\", "/"),
        }
        if render_enabled:
            mp3_path = MUSIC_DIR / f"{stem}.mp3"
            with tempfile.TemporaryDirectory(prefix="operation-zero-audio-") as temp_dir:
                raw_wav = Path(temp_dir) / "render.wav"
                subprocess.run(
                    ["fluidsynth", "-ni", "-F", str(raw_wav), "-r", "44100", "-g", "0.65", args.soundfont, str(midi_path)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                )
                subprocess.run(
                    ["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", str(raw_wav),
                     "-af", "loudnorm=I=-18:TP=-1.2:LRA=10", "-codec:a", "libmp3lame",
                     "-b:a", "160k", "-ar", "44100", "-ac", "2", "-write_xing", "0",
                     "-metadata", f"title={title}", "-metadata", "artist=Operation Zero Original Score",
                     "-metadata", "album=Operation Zero Original Soundtrack", str(mp3_path)],
                    check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE,
                )
            item["file"] = str(mp3_path.relative_to(ROOT)).replace("\\", "/")
            item["sha256"] = hashlib.sha256(mp3_path.read_bytes()).hexdigest()
            item["bytes"] = mp3_path.stat().st_size
            duration = subprocess.check_output(
                ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=noprint_wrappers=1:nokey=1", str(mp3_path)],
                text=True,
            ).strip()
            item["durationSeconds"] = round(float(duration), 2)
            print(f"Rendered {mp3_path.relative_to(ROOT)} ({item['durationSeconds']}s, {item['bytes']} bytes)")
        manifest["tracks"].append(item)

    (MUSIC_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    (SOURCE_DIR / "README.md").write_text(
        "# Original Operation Zero MIDI sources\n\n"
        "These three 32-bar MIDI arrangements were composed specifically for Operation Zero. "
        "They are the editable source for the main-menu, standard-combat and Zombies score. "
        "The source arrangements are licensed under the MIT license included in the music asset folder.\n",
        encoding="utf-8",
    )
    (MUSIC_DIR / "README.md").write_text(
        "# Operation Zero original soundtrack\n\n"
        "The menu, combat and Zombies loops are original 32-bar arrangements. MP3 files are rendered "
        "from the MIDI sources using FluidR3_GM.sf2 and FluidSynth. The FluidR3 soundfont is MIT-licensed; "
        "see LICENSE.txt and ASSET_REGISTER.md for attribution. Track metadata and SHA-256 hashes "
        "are recorded in manifest.json.\n",
        encoding="utf-8",
    )
    print("Generated original MIDI sources and soundtrack manifest.")


if __name__ == "__main__":
    main()
