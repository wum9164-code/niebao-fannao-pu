import math, os, random, struct, subprocess, wave

SR = 44100
OUT_DIR = os.path.join("assets", "sfx")
TMP_DIR = os.path.join(".tmp_wav")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(TMP_DIR, exist_ok=True)

def save_and_encode(name, samples):
    peak = max((abs(s) for s in samples), default=1.0)
    gain = min(0.84 / peak, 1.0) if peak > 0.001 else 1.0
    fade_n = min(int(SR * 0.008), len(samples))
    pcm = bytearray()
    for i, s in enumerate(samples):
        v = s * gain
        if i >= len(samples) - fade_n:
            v *= (len(samples) - 1 - i) / max(1, fade_n)
        pcm += struct.pack("<h", int(max(-0.98, min(0.98, v)) * 32767))
    wav_path = os.path.join(TMP_DIR, f"{name}.wav")
    mp3_path = os.path.join(OUT_DIR, f"{name}.mp3")
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1); wf.setsampwidth(2); wf.setframerate(SR); wf.writeframes(pcm)
    subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", wav_path, "-ar", "44100", "-ac", "1", "-b:a", "96k", mp3_path], check=True)

def make_bubble_pop(f_start, f_end, dur, snap_amp=0.35, seed=1):
    rng = random.Random(seed)
    n = int(SR * dur); out = [0.0] * n; phase = 0.0; lp = 0.0
    for i in range(n):
        t = i / SR
        if t < 0.012:
            freq = f_start * (0.65 + 0.85 * (t / 0.012))
        else:
            u = (t - 0.012) / max(0.001, dur - 0.012)
            freq = f_start * 1.5 * math.exp(-u * math.log(max(1.1, (f_start * 1.5) / f_end)))
        phase += 2.0 * math.pi * freq / SR
        env = math.exp(-t * 36.0) * (1.0 - math.exp(-t * 900.0))
        body = math.sin(phase) * 0.82 + math.sin(phase * 2.02) * 0.18
        lp = lp * 0.45 + rng.uniform(-1.0, 1.0) * 0.55
        snap_env = math.exp(-t * 280.0) if t < 0.015 else 0.0
        out[i] = body * env + lp * snap_env * snap_amp
    return out

def make_mochi():
    n = int(SR * 0.155); out = [0.0] * n; phase = 0.0
    for i in range(n):
        t = i / SR
        freq = 300.0 + 340.0 * math.sin(min(1.0, t / 0.075) * math.pi * 0.85) * math.exp(-t * 9.0)
        phase += 2.0 * math.pi * freq / SR
        env = math.sin(min(1.0, t / 0.012) * math.pi / 2.0) * math.exp(-t * 20.0)
        out[i] = (math.sin(phase) * 0.85 + math.sin(phase * 2.0) * 0.15) * env
    return out

def make_chime(dur, notes, decay):
    n = int(SR * dur); out = [0.0] * n
    for start_t, freq, amp in notes:
        s0 = int(start_t * SR)
        for i in range(s0, n):
            t = (i - s0) / SR
            env = (1.0 - math.exp(-t * 350.0)) * math.exp(-t * decay)
            out[i] += (math.sin(2 * math.pi * freq * t) * 0.75 + math.sin(2 * math.pi * freq * 2.0 * t) * 0.25 * math.exp(-t * 18.0)) * env * amp
    return out

def make_boom():
    rng = random.Random(42); n = int(SR * 0.30); out = [0.0] * n; phase = 0.0; lp = 0.0
    for i in range(n):
        t = i / SR
        phase += 2.0 * math.pi * (220.0 * math.exp(-t * 14.0) + 68.0) / SR
        env = (1.0 - math.exp(-t * 500.0)) * math.exp(-t * 15.0)
        lp = lp * 0.72 + rng.uniform(-1.0, 1.0) * 0.28
        out[i] = math.sin(phase) * env * 0.8 + lp * math.exp(-t * 48.0) * 0.42 + math.sin(2 * math.pi * 880.0 * t) * math.exp(-t * 28.0) * 0.24
    return out

save_and_encode("pop1", make_bubble_pop(580, 170, 0.095, 0.38, 11))
save_and_encode("pop2", make_bubble_pop(690, 210, 0.090, 0.35, 22))
save_and_encode("pop3", make_bubble_pop(510, 155, 0.105, 0.40, 33))
save_and_encode("mochi", make_mochi())
save_and_encode("gold", make_chime(0.32, [(0.0, 1046.5, 0.55), (0.045, 1318.5, 0.55), (0.09, 1568.0, 0.65), (0.135, 2093.0, 0.50)], 16.0))
save_and_encode("boom", make_boom())
save_and_encode("clear", make_chime(0.48, [(0.0, 523.25, 0.45), (0.055, 659.25, 0.48), (0.11, 783.99, 0.52), (0.165, 1046.5, 0.60), (0.22, 1318.5, 0.55)], 11.0))
save_and_encode("tick", make_chime(0.085, [(0.0, 880.0, 0.85)], 45.0))
save_and_encode("finish", make_chime(0.78, [(0.0, 523.25, 0.42), (0.08, 659.25, 0.44), (0.16, 783.99, 0.46), (0.24, 987.77, 0.42), (0.32, 1046.5, 0.58), (0.32, 523.25, 0.35), (0.32, 659.25, 0.30)], 6.5))
