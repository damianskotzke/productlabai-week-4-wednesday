/** A point or a size in board ("world") units or in screen pixels. */
export type Point = { x: number; y: number }

export type Rect = { x: number; y: number; width: number; height: number }

/** The camera. Screen position = world position * scale + (x, y). */
export type View = { x: number; y: number; scale: number }

export type Side = "top" | "right" | "bottom" | "left"

export type ReactionKind =
  | "thumbs-up"
  | "star"
  | "sad"
  | "heart"
  | "idea"
  | "laugh"
  | "clap"
  | "question"
  | "dog"

/**
 * A reaction badge on a node.
 * `x` and `y` are fractions of the node box (0 = left/top, 1 = right/bottom).
 */
export type Reaction = {
  kind: ReactionKind
  x: number
  y: number
  rotation: number
  /** Who gave the reaction: a GitHub username or a random browser id. Old reactions have none. */
  by?: string
}

/** A small label on a node. Position works the same as for a reaction. */
export type Tag = { text: string; x: number; y: number; rotation: number }

/** Data that every node can have, whatever its type. The node shell draws it. */
export type SharedNodeData = {
  reactions?: Reaction[]
  tags?: Tag[]
}

/** One item on the board. `data` holds the fields of the node type. */
export type BoardNode = {
  id: string
  type: string
  x: number
  y: number
  width: number
  height: number
  /** Stack order. A higher number is nearer to the front. */
  z: number
  data: Record<string, unknown> & SharedNodeData
  /** Who made the node: the GitHub username that the person set in the top bar, or `null`. */
  createdBy: string | null
}

/** A connector between two nodes. */
export type BoardEdge = {
  id: string
  source: string
  target: string
  dashed: boolean
}

/**
 * What the person selected: one node, one connector, or a group of two or more nodes.
 */
export type Selection =
  { kind: "node"; id: string } | { kind: "edge"; id: string } | { kind: "nodes"; ids: string[] } | null

export type BoardSnapshot = {
  title: string
  nodes: BoardNode[]
  edges: BoardEdge[]
}
