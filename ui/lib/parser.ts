import type { InputType, ParsedInput } from "./types"

export function parseInput(input: string): ParsedInput | null {
  const trimmed = input.trim()
  
  if (trimmed.startsWith("@url=")) {
    return { type: "url", target: trimmed.slice(5).trim() }
  }
  if (trimmed.startsWith("@file=")) {
    return { type: "file", target: trimmed.slice(6).trim() }
  }
  if (trimmed.startsWith("@folder=")) {
    return { type: "folder", target: trimmed.slice(8).trim() }
  }
  
  if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
    return { type: "url", target: trimmed }
  }
  
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("~/")) {
    return { type: "file", target: trimmed }
  }
  
  if (trimmed.includes(".") && !trimmed.includes(" ")) {
    return { type: "url", target: trimmed }
  }
  
  return { type: "url", target: trimmed }
}
