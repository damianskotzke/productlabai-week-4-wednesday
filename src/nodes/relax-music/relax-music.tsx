import { useEffect, useRef, useState } from "react"
import {
  BeachIcon,
  CloudLittleRainIcon,
  MusicNote01Icon,
  PauseIcon,
  PlayIcon,
  StarsIcon,
  VolumeHighIcon,
  VolumeMute02Icon,
} from "@hugeicons/core-free-icons"
import { EditableText } from "@/components/board/editable-text"
import { Icon, type IconSvgElement } from "@/components/icon"
import { cn } from "@/lib/utils"
import type { NodeProps } from "../define-node"

/**
 * The board saves the title and the sound choice. All people see the same choice.
 * Play, pause, mute and volume stay in each browser: the music plays only for you.
 */
export type RelaxMusicData = {
  text: string
  sound: RelaxSound
}

export type RelaxSound = "rain" | "waves" | "calm"

export const RELAX_SOUNDS: { value: RelaxSound; label: string; icon: IconSvgElement }[] = [
  { value: "rain", label: "Rain", icon: CloudLittleRainIcon },
  { value: "waves", label: "Waves", icon: BeachIcon },
  { value: "calm", label: "Calm", icon: StarsIcon },
]

const DEFAULT_VOLUME = 0.5
const FADE_SECONDS = 1.5

/** Old or broken data falls back to rain. */
function soundOf(data: Partial<RelaxMusicData>): RelaxSound {
  return RELAX_SOUNDS.some((option) => option.value === data.sound) ? (data.sound as RelaxSound) : "rain"
}

/* ------------------------------------------------------------------ */
/* Sound engine: the browser makes the sound with the Web Audio API.   */
/* No audio files and no network calls.                                */
/* ------------------------------------------------------------------ */

type Player = { setVolume: (volume: number) => void; stop: () => void }

/** A loop of noise. "brown" noise is deeper and softer than "white" noise. */
function noiseSource(context: AudioContext, color: "white" | "brown"): AudioBufferSourceNode {
  const length = context.sampleRate * 4
  const buffer = context.createBuffer(1, length, context.sampleRate)
  const samples = buffer.getChannelData(0)
  let last = 0
  for (let index = 0; index < length; index++) {
    const white = Math.random() * 2 - 1
    if (color === "white") {
      samples[index] = white
    } else {
      last = (last + 0.02 * white) / 1.02
      samples[index] = last * 3.5
    }
  }
  const source = context.createBufferSource()
  source.buffer = buffer
  source.loop = true
  return source
}

/** A slow wave that changes `target` up and down by `depth`. */
function slowWave(context: AudioContext, target: AudioParam, frequency: number, depth: number) {
  const wave = context.createOscillator()
  wave.frequency.value = frequency
  const amount = context.createGain()
  amount.gain.value = depth
  wave.connect(amount).connect(target)
  return wave
}

/** Connects the nodes of one sound to `output` and gives back the nodes to start. */
function buildSound(context: AudioContext, sound: RelaxSound, output: AudioNode): AudioScheduledSourceNode[] {
  if (sound === "rain") {
    const noise = noiseSource(context, "white")
    const low = new BiquadFilterNode(context, { type: "lowpass", frequency: 1400 })
    const high = new BiquadFilterNode(context, { type: "highpass", frequency: 400 })
    const level = new GainNode(context, { gain: 0.35 })
    noise.connect(high).connect(low).connect(level).connect(output)
    return [noise]
  }

  if (sound === "waves") {
    const noise = noiseSource(context, "brown")
    const low = new BiquadFilterNode(context, { type: "lowpass", frequency: 600 })
    const level = new GainNode(context, { gain: 0.5 })
    noise.connect(low).connect(level).connect(output)
    // One wave each 10 seconds.
    const swell = slowWave(context, level.gain, 0.1, 0.45)
    return [noise, swell]
  }

  // "calm": a soft A minor 9 chord with a slow filter.
  const low = new BiquadFilterNode(context, { type: "lowpass", frequency: 700, Q: 2 })
  const level = new GainNode(context, { gain: 0.12 })
  low.connect(level).connect(output)
  const notes = [110, 164.81, 261.63, 329.63, 493.88]
  const voices = notes.flatMap((frequency) =>
    [-4, 4].map((detune) => {
      const voice = new OscillatorNode(context, { type: "triangle", frequency, detune })
      voice.connect(low)
      return voice
    }),
  )
  const filterWave = slowWave(context, low.frequency, 0.05, 350)
  return [...voices, filterWave]
}

function startSound(sound: RelaxSound, volume: number): Player {
  const context = new AudioContext()
  const master = context.createGain()
  master.gain.setValueAtTime(0, context.currentTime)
  master.gain.linearRampToValueAtTime(volume, context.currentTime + FADE_SECONDS)
  master.connect(context.destination)

  const sources = buildSound(context, sound, master)
  for (const source of sources) source.start()

  return {
    setVolume(next) {
      master.gain.cancelScheduledValues(context.currentTime)
      master.gain.setTargetAtTime(next, context.currentTime, 0.05)
    },
    stop() {
      const now = context.currentTime
      master.gain.cancelScheduledValues(now)
      master.gain.setValueAtTime(master.gain.value, now)
      master.gain.linearRampToValueAtTime(0, now + 0.4)
      setTimeout(() => void context.close(), 500)
    },
  }
}

/* ------------------------------------------------------------------ */
/* Parts                                                               */
/* ------------------------------------------------------------------ */

function RelaxMusic({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="relax-music"
      className={cn(
        "flex size-full flex-col justify-between gap-2 rounded-lg border bg-tint-blue p-3 text-tint-blue-foreground shadow-flat transition-colors",
        "group-[:hover:not([data-selected])]/node:border-edge-dashed group-data-selected/node:border-selection",
        className,
      )}
      {...props}
    />
  )
}

function RelaxMusicHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="relax-music-header"
      className={cn("flex min-w-0 items-center gap-2 [&_svg]:size-5 [&_svg]:shrink-0", className)}
      {...props}
    />
  )
}

function RelaxMusicTitle({ className, ...props }: React.ComponentProps<typeof EditableText>) {
  return (
    <EditableText
      data-slot="relax-music-title"
      className={cn("min-w-0 flex-1 truncate text-base font-medium", className)}
      {...props}
    />
  )
}

function RelaxMusicSounds({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="relax-music-sounds"
      role="radiogroup"
      aria-label="Sound"
      className={cn("flex gap-1", className)}
      {...props}
    />
  )
}

function RelaxMusicSound({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="relax-music-sound"
      type="button"
      role="radio"
      className={cn(
        "flex flex-1 items-center justify-center gap-1 rounded-sm px-1.5 py-1 text-xs transition-colors",
        "hover:bg-white/50 aria-checked:bg-white aria-checked:font-medium aria-checked:shadow-flat",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        className,
      )}
      {...props}
    />
  )
}

function RelaxMusicControls({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="relax-music-controls" className={cn("flex items-center gap-2", className)} {...props} />
  )
}

function RelaxMusicPlayButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="relax-music-play"
      type="button"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-full bg-tint-blue-foreground text-tint-blue",
        "transition-opacity hover:opacity-85 [&_svg]:size-5",
        className,
      )}
      {...props}
    />
  )
}

function RelaxMusicMuteButton({ className, ...props }: React.ComponentProps<"button">) {
  return (
    <button
      data-slot="relax-music-mute"
      type="button"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-white/50",
        "aria-pressed:bg-white aria-pressed:shadow-flat [&_svg]:size-4",
        className,
      )}
      {...props}
    />
  )
}

function RelaxMusicVolume({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      data-slot="relax-music-volume"
      type="range"
      min={0}
      max={1}
      step={0.05}
      aria-label="Volume"
      className={cn("min-w-0 flex-1 accent-tint-blue-foreground disabled:opacity-40", className)}
      {...props}
    />
  )
}

/** The component that the board draws. */
function RelaxMusicNode({ data, editing, updateData, stopEditing }: NodeProps<RelaxMusicData>) {
  const savedSound = soundOf(data)
  // A click changes the sound at once in this browser. The board then saves it for all people.
  const [sound, setSound] = useState(savedSound)
  const [lastSavedSound, setLastSavedSound] = useState(savedSound)
  if (savedSound !== lastSavedSound) {
    // A different person chose a new sound.
    setLastSavedSound(savedSound)
    setSound(savedSound)
  }

  const [playing, setPlaying] = useState(false)
  const [volume, setVolume] = useState(DEFAULT_VOLUME)
  const [muted, setMuted] = useState(false)
  const player = useRef<Player | null>(null)
  // The same values for the effect below, so a volume change does not restart the music.
  const loudness = useRef(DEFAULT_VOLUME)

  // The sound plays only after a click, because browsers block sound before a click.
  function play() {
    try {
      player.current = startSound(sound, loudness.current)
      setPlaying(true)
    } catch {
      // This browser has no Web Audio API. The node stays paused.
    }
  }

  function pause() {
    player.current?.stop()
    player.current = null
    setPlaying(false)
  }

  function chooseSound(next: RelaxSound) {
    setSound(next)
    if (next !== savedSound) updateData({ sound: next })
  }

  function applyLoudness(nextVolume: number, nextMuted: boolean) {
    loudness.current = nextMuted ? 0 : nextVolume
    player.current?.setVolume(loudness.current)
  }

  function changeVolume(next: number) {
    setVolume(next)
    applyLoudness(next, muted)
  }

  function toggleMute() {
    setMuted(!muted)
    applyLoudness(volume, !muted)
  }

  // Change the music that plays now when the sound changes.
  useEffect(() => {
    if (!player.current) return
    player.current.stop()
    player.current = startSound(sound, loudness.current)
  }, [sound])

  // Stop the music when the node leaves the board.
  useEffect(
    () => () => {
      player.current?.stop()
      player.current = null
    },
    [],
  )

  return (
    <RelaxMusic>
      <RelaxMusicHeader>
        <Icon icon={MusicNote01Icon} className={cn(playing && "animate-pulse")} />
        <RelaxMusicTitle
          value={data.text ?? ""}
          editing={editing}
          placeholder="Relax music"
          onChange={(text) => updateData({ text })}
          onDone={stopEditing}
        />
      </RelaxMusicHeader>
      <RelaxMusicSounds>
        {RELAX_SOUNDS.map((option) => (
          <RelaxMusicSound
            key={option.value}
            aria-checked={option.value === sound}
            onClick={() => chooseSound(option.value)}
          >
            <Icon icon={option.icon} />
            {option.label}
          </RelaxMusicSound>
        ))}
      </RelaxMusicSounds>
      <RelaxMusicControls>
        <RelaxMusicPlayButton
          aria-label={playing ? "Pause" : "Play"}
          title={playing ? "Pause" : "Play"}
          onClick={playing ? pause : play}
        >
          <Icon icon={playing ? PauseIcon : PlayIcon} />
        </RelaxMusicPlayButton>
        <RelaxMusicMuteButton
          aria-label={muted ? "Unmute" : "Mute"}
          title={muted ? "Unmute" : "Mute"}
          aria-pressed={muted}
          onClick={toggleMute}
        >
          <Icon icon={muted ? VolumeMute02Icon : VolumeHighIcon} />
        </RelaxMusicMuteButton>
        <RelaxMusicVolume
          value={volume}
          disabled={muted}
          onChange={(event) => changeVolume(Number(event.target.value))}
        />
      </RelaxMusicControls>
    </RelaxMusic>
  )
}

export {
  RelaxMusic,
  RelaxMusicControls,
  RelaxMusicHeader,
  RelaxMusicMuteButton,
  RelaxMusicNode,
  RelaxMusicPlayButton,
  RelaxMusicSound,
  RelaxMusicSounds,
  RelaxMusicTitle,
  RelaxMusicVolume,
  soundOf,
  startSound,
}
