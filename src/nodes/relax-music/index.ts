import { MusicNote01Icon } from "@hugeicons/core-free-icons"
import { defineNode } from "../define-node"
import { RelaxMusicNode, type RelaxMusicData } from "./relax-music"

export default defineNode<RelaxMusicData>({
  type: "relax-music",
  label: "Relax music",
  description: "Plays calm sounds (rain, waves, a soft chord) in your browser.",
  icon: MusicNote01Icon,
  author: "@justynar567-maker",
  defaultSize: { width: 260, height: 150 },
  minSize: { width: 220, height: 140 },
  defaultData: { text: "Relax", sound: "rain" },
  component: RelaxMusicNode,
})
