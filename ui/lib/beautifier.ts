export function beautify(code: string): string {
  let result = code
  let indent = 0
  const lines = result.split("\n")
  const output: string[] = []
  
  for (let line of lines) {
    line = line.trim()
    if (!line) continue
    
    if (line.startsWith("}") || line.startsWith("]") || line.startsWith(")")) {
      indent = Math.max(0, indent - 1)
    }
    
    let formatted = "  ".repeat(indent) + line
    
    const openBraces = (line.match(/{/g) || []).length
    const closeBraces = (line.match(/}/g) || []).length
    const openBrackets = (line.match(/\[/g) || []).length
    const closeBrackets = (line.match(/]/g) || []).length
    const openParens = (line.match(/\(/g) || []).length
    const closeParens = (line.match(/\)/g) || []).length
    
    const netIndent = (openBraces + openBrackets + openParens) - (closeBraces + closeBrackets + closeParens)
    
    output.push(formatted)
    
    if (netIndent > 0) {
      indent += netIndent
    }
  }
  
  return output.join("\n")
}

export function addLineNumbers(code: string, startLine: number = 1): string {
  const lines = code.split("\n")
  const maxDigits = String(startLine + lines.length - 1).length
  
  return lines.map((line, i) => {
    const lineNum = String(startLine + i).padStart(maxDigits, " ")
    return `${lineNum} │ ${line}`
  }).join("\n")
}

export function removeMinification(code: string): string {
  let result = code
  
  result = result.replace(/;(?=[a-zA-Z{[])/g, ";\n")
  result = result.replace(/\{(?=[^{]*[;}])/g, "{\n")
  result = result.replace(/;(?=\s*})/g, ";\n")
  result = result.replace(/,(?=[a-zA-Z_$])/g, ", ")
  
  return result
}

export function detectAndFormat(code: string): string {
  const isMinified = code.split("\n").length < code.length / 80
  
  if (isMinified) {
    let result = removeMinification(code)
    result = beautify(result)
    return result
  }
  
  return beautify(code)
}

export function extractComments(code: string): { line: number; comment: string }[] {
  const comments: { line: number; comment: string }[] = []
  const lines = code.split("\n")
  
  const patterns = [
    /\/\/(.*)$/,
    /\/\*(.*?)\*\//,
  ]
  
  for (let i = 0; i < lines.length; i++) {
    for (const pattern of patterns) {
      const match = lines[i].match(pattern)
      if (match) {
        comments.push({ line: i + 1, comment: match[1] || match[0] })
      }
    }
  }
  
  return comments
}
