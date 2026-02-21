import { createCliRenderer, Box, Text, t, bold, fg, Input, InputRenderableEvents } from "@opentui/core"
import type { ScanResult, InputType, ScanProgress } from "./lib/types"
import { scan, getConfig, setConfig } from "./lib/scanner"
import { BANNER } from "./lib/banner"
import { parseInput } from "./lib/parser"
import { readdirSync, statSync, existsSync } from "fs"
import { join, dirname, basename } from "path"

const results: ScanResult[] = []

const renderer = await createCliRenderer({
  exitOnCtrlC: true,
})

let currentView = "intro"
let scanProgress: ScanProgress | null = null
let currentResult: ScanResult | null = null
let currentChunkIndex = 0
let scrollOffset = 0
let suggestions: { name: string; value: string }[] = []
let selectedSuggestionIndex = 0
let showingSuggestions = false
let introInputRef: any = null
let currentInputPreview: string = ""

function formatInputPreview(value: string): any {
  const urlMatch = value.match(/^(@url=)(.*)$/)
  const fileMatch = value.match(/^(@file=)(.*)$/)
  const folderMatch = value.match(/^(@folder=)(.*)$/)
  
  if (urlMatch) {
    return t`${fg("#4ECDC4")("@url=")}${fg("#888888")(urlMatch[2])}`
  }
  if (fileMatch) {
    return t`${fg("#FF6B6B")("@file=")}${fg("#888888")(fileMatch[2])}`
  }
  if (folderMatch) {
    return t`${fg("#E89500")("@folder=")}${fg("#888888")(folderMatch[2])}`
  }
  
  if (value.startsWith("@")) {
    return t`${fg("#666666")(value)}`
  }
  
  if (value.startsWith("http://") || value.startsWith("https://")) {
    return t`${fg("#4ECDC4")("url")} ${fg("#888888")(value)}`
  }
  
  return t`${fg("#888888")(value)}`
}

function clearRoot() {
  const children = renderer.root.getChildren()
  for (const child of children) {
    renderer.root.remove(child.id)
  }
}

function getPathSuggestions(input: string): { name: string; value: string }[] {
  if (input === "@") {
    return [
      { name: "@url=", value: "@url=" },
      { name: "@file=", value: "@file=" },
      { name: "@folder=", value: "@folder=" },
    ]
  }
  
  if (input.match(/^@u/i)) {
    return [{ name: "@url=", value: "@url=" }]
  }
  if (input.match(/^@fi/i)) {
    return [{ name: "@file=", value: "@file=" }]
  }
  if (input.match(/^@fo/i)) {
    return [{ name: "@folder=", value: "@folder=" }]
  }
  
  const fileMatch = input.match(/^(@file=)(.*)$/)
  const folderMatch = input.match(/^(@folder=)(.*)$/)
  
  if (!fileMatch && !folderMatch) return []
  
  const prefix = fileMatch ? "@file=" : "@folder="
  const type = fileMatch ? "file" : "folder"
  let pathPart = fileMatch ? fileMatch[2] : folderMatch[2]
  
  if (pathPart.startsWith("~")) {
    pathPart = join(process.env.HOME || "", pathPart.slice(1))
  }
  
  let dir = dirname(pathPart)
  let partial = basename(pathPart)
  
  if (pathPart.endsWith("/") || pathPart === "") {
    dir = pathPart || "."
    partial = ""
  }
  
  if (!existsSync(dir)) return []
  
  try {
    const entries = readdirSync(dir)
    const result: { name: string; value: string }[] = []
    
    for (const entry of entries) {
      if (entry.startsWith(".")) continue
      if (partial && !entry.toLowerCase().startsWith(partial.toLowerCase())) continue
      
      const fullPath = join(dir, entry)
      const isDir = statSync(fullPath).isDirectory()
      
      if (type === "folder" && !isDir) continue
      
      const displayPath = join(dir, entry) + (isDir ? "/" : "")
      result.push({
        name: displayPath,
        value: prefix + displayPath,
      })
      
      if (result.length >= 8) break
    }
    
    return result
  } catch {
    return []
  }
}

async function handleScan(target: string, type: InputType) {
  currentView = "scanning"
  showingSuggestions = false
  renderScanningView()
  
  const result = await scan(target, type, (progress) => {
    scanProgress = progress
    renderScanningView()
  })
  
  results.unshift(result)
  currentResult = result
  currentChunkIndex = 0
  scrollOffset = 0
  
  if (result.chunks && result.chunks.length > 0) {
    currentView = "editor"
    renderEditorView()
  } else {
    currentView = "intro"
    renderIntroView(result.content)
  }
}

async function handleConfigSave(key: string, value: string) {
  await setConfig(key, value)
  currentView = "intro"
  renderIntroView()
}

function updateSuggestions() {
  const container = renderer.root.getChildById("suggestions-container")
  if (!container) return
  
  container.removeChildren()
  
  const previewContainer = renderer.root.getChildById("preview-container")
  if (previewContainer) {
    previewContainer.removeChildren()
    if (currentInputPreview) {
      previewContainer.add(
        Text({ content: formatInputPreview(currentInputPreview) })
      )
    }
  }
  
  if (!showingSuggestions || suggestions.length === 0) return
  
  for (let i = 0; i < suggestions.length; i++) {
    const s = suggestions[i]
    const isSelected = i === selectedSuggestionIndex
    
    let displayContent: any
    if (s.name === "@url=") {
      displayContent = t`${fg("#4ECDC4")("@url=")}`
    } else if (s.name === "@file=") {
      displayContent = t`${fg("#FF6B6B")("@file=")}`
    } else if (s.name === "@folder=") {
      displayContent = t`${fg("#E89500")("@folder=")}`
    } else {
      displayContent = s.name
    }
    
    container.add(
      Text({
        content: t`  ${isSelected ? fg("#eb9f2e")("▸") : " "} ${displayContent}`,
      })
    )
  }
}

function renderIntroView(errorMsg?: string) {
  clearRoot()
  currentView = "intro"
  showingSuggestions = false
  suggestions = []
  
  const introInput = Input({
    id: "intro-input",
    placeholder: " Enter target...",
    width: "100%",
    textColor: "#ffffff",
    cursorColor: "#eb9f2e",
  })
  
  introInputRef = introInput
  
  introInput.on(InputRenderableEvents.INPUT, (value: string) => {
    currentInputPreview = value
    suggestions = getPathSuggestions(value)
    selectedSuggestionIndex = 0
    showingSuggestions = suggestions.length > 0
    updateSuggestions()
  })
  
  introInput.on(InputRenderableEvents.ENTER, async (value: string) => {
    if (!value.trim()) return
    const parsed = parseInput(value)
    if (parsed) {
      await handleScan(parsed.target, parsed.type)
    }
  })
  
  renderer.root.add(
    Box(
      { width: "100%", height: "100%", flexDirection: "column" },
      Box(
        { flexGrow: 1, flexDirection: "column", justifyContent: "center", alignItems: "center" },
        Text({ content: BANNER, fg: "#E89500" }),
        Text({ content: "", marginBottom: 1 }),
        Text({ content: "i scan secrets in JavaScript for you <3", fg: "#666666" }),
        Text({ content: "", marginBottom: 2 }),
        Box(
          {
            width: "60%",
            borderStyle: "heavy",
            borderColor: "#eb9f2e",
            padding: 0,
          },
          introInput,
        ),
        Box({ id: "suggestions-container", flexDirection: "column", alignItems: "center", marginTop: 0 }),
        Box({ id: "preview-container", flexDirection: "column", alignItems: "center", marginTop: 0 }),
        Text({ content: "", marginBottom: 1 }),
        Text({ content: t`${fg("#6b5b1e")("!")} ${fg("#8b7b2e")("Tip")} ${fg("#4a4a4a")("@url= @file= @folder=")}` }),
        errorMsg ? Text({ content: t`${fg("#FF6B6B")(errorMsg)}`, marginTop: 1 }) : Text({ content: "" }),
      ),
      Box(
        { width: "100%", height: 1, flexDirection: "row", justifyContent: "center" },
        Text({ content: t`${fg("#333333")("Enter")} ${fg("#666666")("scan")}   ${fg("#333333")("Tab")} ${fg("#666666")("autocomplete")}   ${fg("#333333")("Ctrl+G")} ${fg("#666666")("config")}` }),
      ),
    )
  )
  
  setTimeout(() => introInput.focus(), 50)
}

function renderScanningView() {
  clearRoot()
  
  const status = scanProgress?.status || "initializing"
  const chunk = scanProgress?.chunk || 0
  const total = scanProgress?.totalChunks || 1
  const line = scanProgress?.currentLine || 0
  
  const statusText: Record<string, string> = {
    fetching: "Fetching content...",
    beautifying: "Beautifying code...",
    chunking: "Splitting into chunks...",
    analyzing: `Analyzing chunk ${chunk}/${total}`,
    done: "Analysis complete",
  }
  
  const progressWidth = 50
  const progress = total > 0 ? Math.floor((chunk / total) * progressWidth) : 0
  const progressBar = "█".repeat(progress) + "░".repeat(progressWidth - progress)
  
  renderer.root.add(
    Box(
      { width: "100%", height: "100%", flexDirection: "column" },
      Box(
        { flexGrow: 1, flexDirection: "column", justifyContent: "center", alignItems: "center" },
        Text({ content: t`${bold(fg("#E89500")("JSUS"))}` }),
        Text({ content: "" }),
        Text({ content: statusText[status] || status, fg: "#888888" }),
        Text({ content: "" }),
        Text({ content: progressBar, fg: "#E89500" }),
        Text({ content: "" }),
        Text({ content: t`${fg("#666666")("Line:")} ${fg("#888888")(String(line))}` }),
        Text({ content: "" }),
        Text({ content: t`${fg("#4ECDC4")("Please wait...")}` }),
      ),
      Box(
        { width: "100%", height: 1, flexDirection: "row", justifyContent: "center" },
        Text({ content: t`${fg("#666666")("Scanning...")}` }),
      ),
    )
  )
}

function renderEditorView() {
  clearRoot()
  
  if (!currentResult || !currentResult.chunks || currentResult.chunks.length === 0) {
    currentView = "intro"
    renderIntroView()
    return
  }
  
  const chunk = currentResult.chunks[currentChunkIndex]
  const highlights = currentResult.highlights || []
  const lines = chunk.code.split("\n")
  
  const lineElements: any[] = []
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const lineNum = chunk.lineStart + i
    const lineContent = lines[i]
    const highlight = highlights.find(h => h.line === lineNum)
    
    let fgColor = "#888888"
    let prefix = "  "
    
    if (highlight) {
      fgColor = highlight.severity === "critical" ? "#FF0000" : 
                highlight.severity === "high" ? "#FF6B6B" : "#FFA500"
      prefix = highlight.severity === "critical" ? "!!" : "! "
    }
    
    lineElements.push(
      Text({
        content: t`${fg("#444444")(prefix)}${fg("#555555")(String(lineNum).padStart(4, " "))} ${fg("#333333")("│")} ${fg(fgColor)(lineContent.slice(0, 80))}`,
        marginBottom: 0,
      })
    )
  }
  
  const findings = currentResult.highlights?.length || 0
  const totalChunks = currentResult.chunks.length
  
  renderer.root.add(
    Box(
      { width: "100%", height: "100%", flexDirection: "column", padding: 1 },
      Box(
        { flexDirection: "row", justifyContent: "space-between", marginBottom: 1 },
        Text({ content: t`${bold(fg("#E89500")("Editor"))} ${fg("#666666")(`Lines ${chunk.lineStart}-${chunk.lineEnd}`)}` }),
        Text({ content: t`${fg("#FF6B6B")(String(findings))} ${fg("#666666")("findings")}` }),
      ),
      Text({ content: "─".repeat(70), fg: "#222222" }),
      Text({ content: "" }),
      Box({ flexGrow: 1, flexDirection: "column" }, ...lineElements),
      Text({ content: "" }),
      Box(
        { flexDirection: "row", gap: 2 },
        Text({ content: t`${fg("#333333")("Chunk")} ${fg("#E89500")(String(currentChunkIndex + 1))}${fg("#666666")(`/${totalChunks}`)}` }),
      ),
      Text({ content: "" }),
      Box(
        { width: "100%", height: 1, flexDirection: "row", justifyContent: "center" },
        Text({ content: t`${fg("#333333")("←→")} ${fg("#666666")("navigate")}   ${fg("#333333")("Esc")} ${fg("#666666")("new scan")}   ${fg("#333333")("Ctrl+C")} ${fg("#666666")("exit")}` }),
      ),
    )
  )
}

async function renderConfigView() {
  clearRoot()
  currentView = "config"
  
  const config = await getConfig()
  
  const keyInput = Input({
    id: "key-input",
    placeholder: "Enter API key...",
    width: "100%",
    backgroundColor: "#1a1a2e",
    focusedBackgroundColor: "#16213e",
    textColor: "#ffffff",
    placeholderColor: "#555555",
    cursorColor: "#eb9f2e",
  })
  
  keyInput.on(InputRenderableEvents.ENTER, async (value: string) => {
    if (value.trim()) {
      await handleConfigSave("key", value.trim())
    }
  })
  
  setTimeout(() => keyInput.focus(), 50)
  
  const maskedKey = config.apiKey ? config.apiKey.slice(0, 4) + "****" + config.apiKey.slice(-4) : "not set"
  
  renderer.root.add(
    Box(
      { width: "100%", height: "100%", flexDirection: "column" },
      Box(
        { flexGrow: 1, flexDirection: "column", justifyContent: "center", alignItems: "center" },
        Text({ content: t`${bold(fg("#E89500")("Configuration"))}` }),
        Text({ content: "─".repeat(40), fg: "#222222" }),
        Text({ content: "" }),
        Text({ content: t`  ${fg("#666666")("API Key:")} ${fg("#888888")(maskedKey)}` }),
        Text({ content: t`  ${fg("#666666")("Model:")} ${fg("#888888")(config.model)}` }),
        Text({ content: "" }),
        Text({ content: t`${fg("#666666")("Enter new API key:")}` }),
        Text({ content: "" }),
        Box(
          {
            width: "60%",
            borderStyle: "heavy",
            borderColor: "#eb9f2e",
            padding: 0,
          },
          keyInput,
        ),
      ),
      Box(
        { width: "100%", height: 1, flexDirection: "row", justifyContent: "center" },
        Text({ content: t`${fg("#333333")("Enter")} ${fg("#666666")("save")}   ${fg("#333333")("Esc")} ${fg("#666666")("back")}   ${fg("#333333")("Ctrl+C")} ${fg("#666666")("exit")}` }),
      ),
    )
  )
}

renderer.keyInput.on("keypress", async (key: any) => {
  if (currentView === "intro") {
    if (key.name === "g" && key.ctrl) {
      await renderConfigView()
    } else if (showingSuggestions && suggestions.length > 0) {
      if (key.name === "down") {
        selectedSuggestionIndex = Math.min(selectedSuggestionIndex + 1, suggestions.length - 1)
        updateSuggestions()
      } else if (key.name === "up") {
        selectedSuggestionIndex = Math.max(selectedSuggestionIndex - 1, 0)
        updateSuggestions()
      } else if (key.name === "tab") {
        if (introInputRef && suggestions[selectedSuggestionIndex]) {
          introInputRef.value = suggestions[selectedSuggestionIndex].value
          showingSuggestions = false
          updateSuggestions()
        }
      } else if (key.name === "escape") {
        showingSuggestions = false
        updateSuggestions()
      }
    }
  } else if (currentView === "scanning") {
    // Do nothing
  } else if (currentView === "editor") {
    if (key.name === "escape") {
      currentView = "intro"
      renderIntroView()
    } else if (key.name === "left" && currentResult?.chunks && currentChunkIndex > 0) {
      currentChunkIndex--
      scrollOffset = 0
      renderEditorView()
    } else if (key.name === "right" && currentResult?.chunks && currentChunkIndex < currentResult.chunks.length - 1) {
      currentChunkIndex++
      scrollOffset = 0
      renderEditorView()
    } else if (key.name === "up") {
      scrollOffset = Math.max(0, scrollOffset - 5)
      renderEditorView()
    } else if (key.name === "down") {
      scrollOffset += 5
      renderEditorView()
    }
  } else if (currentView === "config" && key.name === "escape") {
    currentView = "intro"
    renderIntroView()
  }
})

renderIntroView()
