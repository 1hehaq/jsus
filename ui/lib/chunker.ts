export function chunkCode(content: string, maxChunkSize: number = 50000): string[] {
  const lines = content.split("\n")
  const chunks: string[] = []
  let currentChunk: string[] = []
  let currentSize = 0
  
  for (const line of lines) {
    if (currentSize + line.length > maxChunkSize && currentChunk.length > 0) {
      chunks.push(currentChunk.join("\n"))
      currentChunk = []
      currentSize = 0
    }
    currentChunk.push(line)
    currentSize += line.length + 1
  }
  
  if (currentChunk.length > 0) {
    chunks.push(currentChunk.join("\n"))
  }
  
  return chunks
}

export function findFunctionBoundaries(content: string): { start: number; end: number; name: string }[] {
  const boundaries: { start: number; end: number; name: string }[] = []
  const lines = content.split("\n")
  
  const patterns = [
    /function\s+(\w+)\s*\(/,
    /const\s+(\w+)\s*=\s*(?:async\s*)?\(?/,
    /(\w+)\s*:\s*function/,
    /(\w+)\s*=\s*function/,
    /class\s+(\w+)/,
  ]
  
  let braceCount = 0
  let inFunction = false
  let funcStart = 0
  let funcName = ""
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    
    if (!inFunction) {
      for (const pattern of patterns) {
        const match = line.match(pattern)
        if (match) {
          funcStart = i
          funcName = match[1] || "anonymous"
          inFunction = true
          break
        }
      }
    }
    
    if (inFunction) {
      braceCount += (line.match(/{/g) || []).length
      braceCount -= (line.match(/}/g) || []).length
      
      if (braceCount <= 0) {
        boundaries.push({ start: funcStart, end: i, name: funcName })
        inFunction = false
        braceCount = 0
      }
    }
  }
  
  return boundaries
}

export function smartChunk(content: string, maxChunkSize: number = 50000): { chunk: string; lineStart: number; lineEnd: number }[] {
  const lines = content.split("\n")
  const chunks: { chunk: string; lineStart: number; lineEnd: number }[] = []
  
  let currentStart = 0
  let currentLines: string[] = []
  let currentSize = 0
  
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    
    if (currentSize + line.length > maxChunkSize && currentLines.length > 0) {
      const isFunctionEnd = /^\s*}\s*(?:,|;|\)|$)/.test(line) || /^\s*}\s*$/.test(line)
      
      if (!isFunctionEnd || currentSize > maxChunkSize * 1.5) {
        chunks.push({
          chunk: currentLines.join("\n"),
          lineStart: currentStart,
          lineEnd: i - 1,
        })
        currentLines = []
        currentStart = i
        currentSize = 0
      }
    }
    
    currentLines.push(line)
    currentSize += line.length + 1
  }
  
  if (currentLines.length > 0) {
    chunks.push({
      chunk: currentLines.join("\n"),
      lineStart: currentStart,
      lineEnd: lines.length - 1,
    })
  }
  
  return chunks
}
