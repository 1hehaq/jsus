import { Box, Text, Input, InputRenderableEvents, t, bold, fg } from "@opentui/core"
import type { ChatMessage } from "../lib/types"
import { parseInput } from "../lib/parser"

export function renderScanner(
  messages: ChatMessage[],
  onScan: (target: string, type: "url" | "file" | "folder") => Promise<void>
): any {
  const messageElements: any[] = []
  
  for (const msg of messages.slice(-5)) {
    if (msg.type === "user") {
      messageElements.push(
        Box(
          { width: "100%", marginBottom: 1 },
          Text({ content: t`${fg("#4ECDC4")(">")} ${msg.content}` }),
        )
      )
    } else if (msg.type === "result") {
      const color = msg.findings && msg.findings > 0 ? "#FF6B6B" : "#4ECDC4"
      messageElements.push(
        Box(
          { width: "100%", marginBottom: 1 },
          Text({ content: t`  ${fg(color)(msg.findings && msg.findings > 0 ? `${msg.findings} secrets found` : "Clean")}` }),
        )
      )
    }
  }
  
  const input = Input({
    id: "chat-input",
    placeholder: "Enter URL or @file=/path/to/file.js",
    width: 70,
    backgroundColor: "#0d0d0d",
    focusedBackgroundColor: "#151515",
    textColor: "#FFFFFF",
    cursorColor: "#E89500",
  })
  
  input.on(InputRenderableEvents.ENTER, async (value: string) => {
    if (!value.trim()) return
    
    const parsed = parseInput(value)
    if (parsed) {
      await onScan(parsed.target, parsed.type)
    }
  })
  
  setTimeout(() => input.focus(), 50)
  
  return Box(
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      padding: 2,
    },
    Box(
      { marginBottom: 2 },
      Text({ content: t`${bold(fg("#E89500")("JSUS"))} ${fg("#666666")("v1.0.0")}` }),
    ),
    Box(
      {
        width: 70,
        height: 8,
        flexDirection: "column",
        marginBottom: 1,
      },
      ...messageElements,
    ),
    Box(
      { width: 70, flexDirection: "column", marginBottom: 2 },
      input,
    ),
    Box(
      { flexDirection: "column", gap: 1 },
      Text({ 
        content: t`${fg("#666666")("@url=https://...")} ${fg("#444444")("scan a URL")}`,
      }),
      Text({ 
        content: t`${fg("#666666")("@file=/path/file.js")} ${fg("#444444")("scan a local file")}`,
      }),
      Text({ 
        content: t`${fg("#666666")("@folder=/path/")} ${fg("#444444")("scan all JS in folder")}`,
      }),
    ),
    Box(
      { marginTop: 2 },
      Text({ 
        content: t`${fg("#333333")("Enter")} ${fg("#666666")("scan")}  ${fg("#333333")("g")} ${fg("#666666")("config")}  ${fg("#333333")("Esc")} ${fg("#666666")("back")}`,
      }),
    ),
  )
}
