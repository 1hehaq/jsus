import type { ScanResult, InputType, ScanProgress, ProgressCallback } from "./types"
import { smartChunk } from "./chunker"
import { detectAndFormat, addLineNumbers } from "./beautifier"

const MAX_CONTENT_SIZE = 800000
const API_URL = "https://generativelanguage.googleapis.com/v1beta/models"

const SECRET_PATTERNS = [
  /(api[_-]?key|apikey|secret[_-]?key|auth[_-]?token|access[_-]?token|bearer|jwt|oauth|client[_-]?secret)["'\s:=]+[a-zA-Z0-9_\-\x]{16,}/gi,
  /(password|passwd|pwd|credential)["'\s:=]+[^\s"']{8,}/gi,
  /(private[_-]?key|ssh[_-]?key|pgp)["'\s:=]+-----/gi,
  /(aws[_-]?access|aws[_-]?secret)["'\s:=]+[A-Za-z0-9/+=]{20,}/gi,
  /(stripe[_-]?key|paypal[_-]?secret|braintree)["'\s:=]+[a-zA-Z0-9_\-\x]{20,}/gi,
  /sk-[a-zA-Z0-9]{20,}/g,
  /ghp_[a-zA-Z0-9]{36,}/g,
  /xox[baprs]-[a-zA-Z0-9]{10,}/g,
  /firebase[_-]?(key|secret)["'\s:=]+[a-zA-Z0-9_\-\x]{20,}/gi,
  /(sendgrid|twilio|mailgun)[_-]?key["'\s:=]+[a-zA-Z0-9_\-\x]{20,}/gi,
  /(database|db[_-]?connection|mongo|redis)[_-]?(url|conn|connection)["'\s:=]+[a-zA-Z]+:\/\//gi,
  /AKIA[0-9A-Z]{16}/g,
  /["'](sk_live_|pk_live_|rk_live_|tk_live_)[a-zA-Z0-9]{24,}["']/g,
  /(google[_-]?api[_-]?key|gcp[_-]?key)["'\s:=]+[a-zA-Z0-9_\-\x]{20,}/gi,
]

interface ProviderConfig {
  apiKey: string
  model: string
  apiUrl: string
  webhookUrl: string
}

async function loadConfig(): Promise<ProviderConfig> {
  const configPath = `${process.env.HOME}/.config/jsus/provider.yaml`
  const defaultConfig: ProviderConfig = {
    apiKey: "",
    model: "gemini-2.0-flash",
    apiUrl: API_URL,
    webhookUrl: "",
  }
  
  try {
    const file = Bun.file(configPath)
    if (!(await file.exists())) {
      return defaultConfig
    }
    
    const content = await file.text()
    const config: Record<string, string> = {}
    
    for (const line of content.split("\n")) {
      const match = line.match(/^(\w+):\s*"?(.+?)"?\s*$/)
      if (match) {
        config[match[1]] = match[2]
      }
    }
    
    return {
      apiKey: config.api_key || "",
      model: config.model || defaultConfig.model,
      apiUrl: config.api_url || defaultConfig.apiUrl,
      webhookUrl: config.webhook_url || "",
    }
  } catch {
    return defaultConfig
  }
}

async function callAI(prompt: string, config: ProviderConfig): Promise<string> {
  const url = `${config.apiUrl}/${config.model}:generateContent?key=${config.apiKey}`
  
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
    }),
  })
  
  const data = await response.json() as any
  return data.candidates?.[0]?.content?.parts?.[0]?.text || ""
}

async function fetchContent(target: string, type: InputType): Promise<string> {
  if (type === "url") {
    const response = await fetch(target)
    return await response.text()
  }
  
  if (type === "file") {
    const file = Bun.file(target)
    return await file.text()
  }
  
  return ""
}

function findMatches(content: string): string[] {
  const matches: string[] = []
  const lines = content.split("\n")
  
  for (let i = 0; i < lines.length; i++) {
    for (const pattern of SECRET_PATTERNS) {
      pattern.lastIndex = 0
      if (pattern.test(lines[i])) {
        matches.push(`Line ${i + 1}: ${lines[i].trim().slice(0, 100)}`)
      }
    }
  }
  
  return matches
}

function parseHighlights(aiResponse: string): { line: number; severity: string; type: string }[] {
  const highlights: { line: number; severity: string; type: string }[] = []
  const lines = aiResponse.split("\n")
  
  for (const line of lines) {
    const match = line.match(/Line (\d+):\s*(.+)/i)
    if (match) {
      const lineNum = parseInt(match[1])
      const rest = match[2].toLowerCase()
      
      let severity = "medium"
      if (rest.includes("critical")) severity = "critical"
      else if (rest.includes("high")) severity = "high"
      
      let type = "secret"
      if (rest.includes("api") || rest.includes("key")) type = "api_key"
      else if (rest.includes("token")) type = "token"
      else if (rest.includes("password")) type = "password"
      else if (rest.includes("aws")) type = "aws_credential"
      
      highlights.push({ line: lineNum, severity, type })
    }
  }
  
  return highlights
}

export async function scan(
  target: string, 
  type: InputType,
  onProgress?: ProgressCallback
): Promise<ScanResult> {
  const config = await loadConfig()
  
  if (!config.apiKey) {
    return {
      target,
      content: "Error: API key not configured. Press 'g' to configure",
      findings: 0,
      type,
    }
  }
  
  try {
    onProgress?.({ chunk: 0, totalChunks: 1, currentLine: 0, status: "fetching" })
    
    let content = await fetchContent(target, type)
    
    if (content.length > MAX_CONTENT_SIZE * 2) {
      return {
        target,
        content: "Error: File too large for analysis",
        findings: 0,
        type,
      }
    }
    
    onProgress?.({ chunk: 0, totalChunks: 1, currentLine: 0, status: "beautifying" })
    
    const beautifiedCode = detectAndFormat(content)
    
    onProgress?.({ chunk: 0, totalChunks: 1, currentLine: 0, status: "chunking" })
    
    const rawChunks = smartChunk(beautifiedCode, 40000)
    const chunks = rawChunks.map(c => ({
      code: addLineNumbers(c.chunk, c.lineStart + 1),
      lineStart: c.lineStart + 1,
      lineEnd: c.lineEnd + 1,
    }))
    
    onProgress?.({ chunk: 0, totalChunks: chunks.length, currentLine: 0, status: "analyzing" })
    
    const allMatches: string[] = []
    const allHighlights: { line: number; severity: string; type: string }[] = []
    
    for (let i = 0; i < chunks.length; i++) {
      const chunk = rawChunks[i]
      onProgress?.({ 
        chunk: i + 1, 
        totalChunks: chunks.length, 
        currentLine: chunk.lineStart,
        status: "analyzing" 
      })
      
      const matches = findMatches(chunk.chunk)
      
      if (matches.length > 0) {
        const prompt = `You are a sensitive information detector. Analyze these potential secrets.

Rules:
- Only report TRUE secrets (MEDIUM to CRITICAL)
- Ignore: "example", "placeholder", "test", "demo", "sample", "xxx"
- Check for mitigations nearby

Format:
-[Vulnerable]-
Line <number>: <type> - <severity>
<code snippet>

Or: -[Not Vulnerable]-

Matches:
${matches.join("\n")}`

        const aiResponse = await callAI(prompt, config)
        
        if (aiResponse.includes("Vulnerable")) {
          allMatches.push(aiResponse)
          
          const chunkHighlights = parseHighlights(aiResponse)
          for (const h of chunkHighlights) {
            allHighlights.push({
              ...h,
              line: h.line,
            })
          }
        }
      }
    }
    
    onProgress?.({ chunk: chunks.length, totalChunks: chunks.length, currentLine: 0, status: "done" })
    
    if (allMatches.length === 0) {
      return {
        target,
        content: "-[Not Vulnerable]-",
        findings: 0,
        type,
        beautifiedCode,
        chunks,
        highlights: [],
      }
    }
    
    return {
      target,
      content: allMatches.join("\n\n"),
      findings: allHighlights.length,
      type,
      beautifiedCode,
      chunks,
      highlights: allHighlights,
    }
  } catch (error) {
    return {
      target,
      content: `Error: ${error}`,
      findings: 0,
      type,
    }
  }
}

export async function setConfig(key: string, value: string): Promise<void> {
  const configPath = `${process.env.HOME}/.config/jsus/provider.yaml`
  
  const configs: Record<string, string> = {}
  
  try {
    const file = Bun.file(configPath)
    if (await file.exists()) {
      const content = await file.text()
      for (const line of content.split("\n")) {
        const match = line.match(/^(\w+):\s*"?(.+?)"?\s*$/)
        if (match) {
          configs[match[1]] = match[2]
        }
      }
    }
  } catch {}
  
  const keyMap: Record<string, string> = {
    "key": "api_key",
    "model": "model",
    "apiurl": "api_url",
    "webhook": "webhook_url",
  }
  
  configs[keyMap[key] || key] = value
  
  let yaml = ""
  for (const [k, v] of Object.entries(configs)) {
    yaml += `${k}: "${v}"\n`
  }
  
  await Bun.write(configPath, yaml)
}

export async function getConfig(): Promise<ProviderConfig> {
  return loadConfig()
}
