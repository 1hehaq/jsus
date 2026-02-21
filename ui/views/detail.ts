import { Box, Text, t, bold, fg } from "@opentui/core"
import type { ScanResult } from "../lib/types"

export function renderDetail(result: ScanResult): any {
  const statusColor = result.findings > 0 ? "#FF6B6B" : "#4ECDC4"
  const status = result.findings > 0 
    ? `${result.findings} secrets found` 
    : "No secrets found"
  
  const lines = result.content.split("\n").slice(0, 15)
  const content = lines.join("\n")
  
  return Box(
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
    },
    Text({ 
      content: t`${bold(result.target)}`,
      fg: statusColor,
      marginBottom: 1 
    }),
    Text({
      content: status,
      fg: "#888888",
      marginBottom: 1,
    }),
    Text({ content: "" }),
    Text({ content: "─".repeat(60), fg: "#333333", marginBottom: 1 }),
    Text({
      content: content,
      fg: "#CCCCCC",
    }),
    Text({ content: "" }),
    Text({ 
      content: t`${fg("#333333")("Esc")} ${fg("#666666")("back")}`,
    }),
  )
}
