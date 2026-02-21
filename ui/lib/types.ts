export interface ScanResult {
  target: string
  content: string
  findings: number
  type: "url" | "file" | "folder"
  beautifiedCode?: string
  chunks?: { code: string; lineStart: number; lineEnd: number }[]
  highlights?: { line: number; severity: string; type: string }[]
}

export interface ChatMessage {
  type: "user" | "system" | "result" | "progress"
  content: string
  findings?: number
  progress?: number
}

export type InputType = "url" | "file" | "folder"

export interface ParsedInput {
  type: InputType
  target: string
}

export interface ScanProgress {
  chunk: number
  totalChunks: number
  currentLine: number
  status: "fetching" | "beautifying" | "chunking" | "analyzing" | "done"
}

export type ProgressCallback = (progress: ScanProgress) => void
