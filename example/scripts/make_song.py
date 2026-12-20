# Synthesizes a 40 s test track: 120 BPM, 4/4, C major.
# Bars 1-4 intro (pad only, quiet) | bars 5-12 verse (drums, bass, pad) | bars 13-20 chorus (louder, + lead melody)
import math, random, struct, wave
SR = 22050
BPM = 120
BEAT = 60 / BPM            # 0.5 s
BAR = 4 * BEAT             # 2 s
BARS = 20
N = int(BARS * BAR * SR)
buf = [0.0] * N
random.seed(7)

def note_hz(midi): return 440 * 2 ** ((midi - 69) / 12)

def add(start_s, dur_s, fn, gain):
    a = int(start_s * SR); b = min(N, int((start_s + dur_s) * SR))
    for i in range(a, b):
        t = (i - a) / SR
        buf[i] += gain * fn(t, dur_s)

def env(t, d, attack=0.01, release=0.08):
    if t < attack: return t / attack
    if t > d - release: return max(0.0, (d - t) / release)
    return 1.0

def tone(freq, shape='sine'):
    def f(t, d):
        ph = 2 * math.pi * freq * t
        if shape == 'saw':
            v = sum(math.sin(ph * k) / k for k in range(1, 6))
        elif shape == 'square':
            v = sum(math.sin(ph * k) / k for k in (1, 3, 5))
        else:
            v = math.sin(ph)
        return v * env(t, d)
    return f

def kick(t, d):
    f = 50 + 120 * math.exp(-t * 30)
    return math.sin(2 * math.pi * f * t) * math.exp(-t * 12)

def snare(t, d):
    return (random.uniform(-1, 1) * 0.8 + math.sin(2 * math.pi * 190 * t) * 0.3) * math.exp(-t * 22)

def hat(t, d):
    return random.uniform(-1, 1) * math.exp(-t * 70)

# C major progression: C - Am - F - G (MIDI roots)
prog = [(60, [60, 64, 67]), (57, [57, 60, 64]), (53, [53, 57, 60]), (55, [55, 59, 62])]
melody = [72, 74, 76, 79, 76, 74, 72, 74]  # chorus lead, eighth-note pairs per beat

for bar in range(BARS):
    t0 = bar * BAR
    root, chord = prog[bar % 4]
    section = 'intro' if bar < 4 else ('verse' if bar < 12 else 'chorus')
    loud = {'intro': 0.5, 'verse': 0.8, 'chorus': 1.0}[section]
    for m in chord:                                   # pad
        add(t0, BAR, tone(note_hz(m), 'sine'), 0.06 * loud)
    if section == 'intro':
        continue
    for beat in range(4):
        tb = t0 + beat * BEAT
        add(tb, 0.35, kick, 0.55 * loud)               # kick on every beat
        if beat in (1, 3): add(tb, 0.25, snare, 0.25 * loud)
        add(tb, 0.05, hat, 0.08 * loud)
        add(tb + BEAT / 2, 0.05, hat, 0.06 * loud)
        add(tb, BEAT * 0.9, tone(note_hz(root - 24), 'square'), 0.16 * loud)  # bass
    if section == 'chorus':
        for k, m in enumerate(melody):
            add(t0 + k * BEAT / 2, BEAT / 2 * 0.95, tone(note_hz(m), 'saw'), 0.07)

peak = max(abs(x) for x in buf)
# Then: afconvert -f m4af -d aac -b 64000 test-song.wav ../assets/test-song.m4a
with wave.open('test-song.wav', 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
    w.writeframes(b''.join(struct.pack('<h', int(x / peak * 0.9 * 32767)) for x in buf))
print('ok', BARS * BAR, 'seconds')
