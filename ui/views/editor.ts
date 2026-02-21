import { Box, Text, ScrollBox, t, fg, bold } from "@opentui/core"

interface HighlightLine {
  line: number
  severity: "critical" | "high" | "medium"
  type: string
}

export function renderEditor(
  code: string,
  startLine: number,
  highlights: HighlightLine[],
  currentLine: number,
  scrollOffset: number
): any {
  const lines = code.split("\n")
  const maxDigits = String(startLine + lines.length).length
  
  const lineElements: any[] = []
  
  for (let i = 0; i < lines.length; i++) {
    const lineNum = startLine + i
    const lineContent = lines[i]
    
    const highlight = highlights.find(h => h.line === lineNum)
    const isCurrentLine = lineNum === currentLine
    
    let lineColor = "#666666"
    let bgColor = "transparent"
    let prefix = "  "
    
    if (highlight) {
      switch (highlight.severity) {
        case "critical":
          lineColor = "#FF0000"
          bgColor = "#330000"
          prefix = "!!"
          break
        case "high":
          lineColor = "#FF6B6B"
          bgColor = "#220000"
          prefix = "! "
          break
        case "medium":
          lineColor = "#FFA500"
          bgColor = "#111100"
          prefix = "? "
          break
      }
    }
    
    if (isCurrentLine) {
      bgColor = "#1a1a2e"
    }
    
    const numStr = String(lineNum).padStart(maxDigits, " ")
    const displayLine = lineContent.length > 120 
      ? lineContent.slice(0, 117) + "..." 
      : lineContent
    
    lineElements.push(
      Box(
        {
          width: "100%",
          height: 1,
          backgroundColor: bgColor,
          flexDirection: "row",
        },
        Text({ content: prefix, fg: lineColor }),
        Text({ content: numStr, fg: "#444444" }),
        Text({ content: " │ ", fg: "#333333" }),
        Text({ 
          content: displayLine || " ", 
          fg: highlight ? lineColor : (isCurrentLine ? "#FFFFFF" : "#AAAAAA") 
        }),
      )
    )
  }
  
  const header = Box(
    {
      width: "100%",
      height: 1,
      backgroundColor: "#0d0d0d",
      flexDirection: "row",
      justifyContent: "space-between",
      paddingLeft: 1,
      paddingRight: 1,
    },
    Text({ 
      content: t`${bold(fg("#E89500")("Editor"))} ${fg("#666666")(`Lines ${startLine}-${startLine + lines.length - 1}`)}`,
    }),
    Text({
      content: t`${fg("#FF6B6B")("!!")} ${fg("#666666")("critical")} ${fg("#FFA500")("!")} ${fg("#666666")("warning")}`,
    }),
  )
  
  const statusLine = Box(
    {
      width: "100%",
      height: 1,
      backgroundColor: "#0a0a0a",
      flexDirection: "row",
      justifyContent: "space-between",
      paddingLeft: 1,
      paddingRight: 1,
    },
    Text({
      content: t`${fg("#333333")("Current:")} ${fg("#888888")(String(currentLine))}`,
    }),
    Text({
      content: t`${fg("#333333")("Findings:")} ${fg("#FF6B6B")(String(highlights.length))}`,
    }),
  )
  
  return Box(
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
    },
    header,
    ScrollBox(
      {
        width: "100%",
        flexGrow: 1,
        scrollTop: scrollOffset,
      },
      ...lineElements,
    ),
    statusLine,
  )
}

export function renderChunkSelector(
  chunks: { lineStart: number; lineEnd: number }[],
  currentIndex: number,
  onSelect: (index: number) => void
): any {
  const chunkElements: any[] = []
  
  for (let i = 0; i < chunks.length; i++) {
    const chunk = chunks[i]
    const isActive = i === currentIndex
    
    chunkElements.push(
      Box(
        {
          width: 20,
          height: 1,
          backgroundColor: isActive ? "#E89500" : "#1a1a1a",
          flexDirection: "row",
          justifyContent: "center",
        },
        Text({ 
          content: `${chunk.lineStart}-${chunk.lineEnd}`,
          fg: isActive ? "#000000" : "#888888",
        }),
      )
    )
  }
  
  return Box(
    {
      flexDirection: "row",
      gap: 1,
    },
    ...chunkElements,
  )
}

export function highlightSecrets(content: string, matches: string[]): HighlightLine[] {
  const highlights: HighlightLine[] = []
  const lines = content.split("\n")
  
  for (const match of matches) {
    const lineMatch = match.match(/Line (\d+):/)
    if (lineMatch) {
      const line = parseInt(lineMatch[1])
      let severity: "critical" | "high" | "medium" = "medium"
      
      const lowerMatch = match.toLowerCase()
      if (lowerMatch.includes("critical") || lowerMatch.includes("aws") || lowerMatch.includes("private_key")) {
        severity = "critical"
      } else if (lowerMatch.includes("high") || lowerMatch.includes("api_key") || lowerMatch.includes("token")) {
        severity = "high"
      }
      
      highlights.push({
        line,
        severity,
        type: "secret",
      })
    }
  }
  
  return highlights
}
