import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { RelaxMusicNode, soundOf, type RelaxMusicData } from "./relax-music"

function renderMusic(data: Partial<RelaxMusicData>, updateData = vi.fn()) {
  render(
    <RelaxMusicNode
      id="1"
      data={{ text: "Relax", sound: "rain", ...data }}
      width={260}
      height={150}
      selected={false}
      editing={false}
      updateData={updateData}
      stopEditing={vi.fn()}
    />,
  )
  return updateData
}

describe("soundOf", () => {
  it("falls back to rain for missing or broken data", () => {
    expect(soundOf({})).toBe("rain")
    expect(soundOf({ sound: "jazz" as never })).toBe("rain")
    expect(soundOf({ sound: "waves" })).toBe("waves")
  })
})

describe("RelaxMusicNode", () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it("shows the title and the chosen sound", () => {
    renderMusic({ text: "Study time", sound: "waves" })
    expect(screen.getByRole("textbox")).toHaveTextContent("Study time")
    expect(screen.getByRole("radio", { name: "Waves" })).toHaveAttribute("aria-checked", "true")
    expect(screen.getByRole("radio", { name: "Rain" })).toHaveAttribute("aria-checked", "false")
  })

  it("changes the sound at once and saves it", () => {
    const updateData = renderMusic({})
    fireEvent.click(screen.getByRole("radio", { name: "Calm" }))
    // The gallery and a slow network do not send the data back. The choice still shows.
    expect(screen.getByRole("radio", { name: "Calm" })).toHaveAttribute("aria-checked", "true")
    expect(updateData).toHaveBeenCalledWith({ sound: "calm" })
  })

  it("follows a sound choice of a different person", () => {
    const props = {
      id: "1",
      width: 260,
      height: 150,
      selected: false,
      editing: false,
      updateData: vi.fn(),
      stopEditing: vi.fn(),
    }
    const { rerender } = render(<RelaxMusicNode {...props} data={{ text: "Relax", sound: "rain" }} />)
    rerender(<RelaxMusicNode {...props} data={{ text: "Relax", sound: "waves" }} />)
    expect(screen.getByRole("radio", { name: "Waves" })).toHaveAttribute("aria-checked", "true")
  })

  it("mutes and unmutes only in this browser", () => {
    const updateData = renderMusic({})
    fireEvent.click(screen.getByRole("button", { name: "Mute" }))
    expect(screen.getByRole("button", { name: "Unmute" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("slider", { name: "Volume" })).toBeDisabled()
    fireEvent.click(screen.getByRole("button", { name: "Unmute" }))
    expect(screen.getByRole("button", { name: "Mute" })).toHaveAttribute("aria-pressed", "false")
    expect(updateData).not.toHaveBeenCalled()
  })

  it("does not crash when the browser has no Web Audio", () => {
    const AudioContextMock = vi.fn(function () {
      throw new Error("no audio in tests")
    })
    vi.stubGlobal("AudioContext", AudioContextMock)
    const updateData = renderMusic({})

    fireEvent.click(screen.getByRole("button", { name: "Play" }))
    expect(AudioContextMock).toHaveBeenCalled()
    // The node goes back to the paused state. Play and pause are not saved to the board.
    expect(screen.getByRole("button", { name: "Play" })).toBeInTheDocument()
    expect(updateData).not.toHaveBeenCalled()
  })

  it("keeps the volume local", () => {
    const updateData = renderMusic({})
    fireEvent.change(screen.getByRole("slider", { name: "Volume" }), { target: { value: "0.2" } })
    expect(screen.getByRole("slider", { name: "Volume" })).toHaveValue("0.2")
    expect(updateData).not.toHaveBeenCalled()
  })
})
