import { Box, Text, Input, InputRenderableEvents, t, bold, fg } from "@opentui/core"

interface ConfigData {
  apiKey: string
  model: string
  apiUrl: string
  webhookUrl: string
}

export function renderConfig(
  config: ConfigData,
  onSave: (key: string, value: string) => Promise<void>
): any {
  const keyInput = Input({
    id: "key-input",
    placeholder: "Enter API key...",
    width: 50,
    backgroundColor: "#1a1a1a",
    focusedBackgroundColor: "#252525",
    textColor: "#FFFFFF",
    cursorColor: "#E89500",
  })
  
  keyInput.on(InputRenderableEvents.ENTER, async (value: string) => {
    if (value.trim()) {
      await onSave("key", value.trim())
    }
  })
  
  setTimeout(() => keyInput.focus(), 50)
  
  const maskedKey = config.apiKey 
    ? config.apiKey.slice(0, 4) + "****" + config.apiKey.slice(-4)
    : "not set"
  
  return Box(
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
    },
    Text({ content: t`${bold(fg("#E89500")("Configuration"))}`, marginBottom: 1 }),
    Text({ content: "─".repeat(50), fg: "#333333", marginBottom: 1 }),
    Text({ content: "" }),
    Text({ 
      content: t`  ${fg("#666666")("API Key:")} ${fg("#E89500")(maskedKey)}`,
      marginBottom: 1 
    }),
    Text({ 
      content: t`  ${fg("#666666")("Model:")} ${fg("#888888")(config.model)}`,
      marginBottom: 1 
    }),
    Text({ 
      content: t`  ${fg("#666666")("API URL:")} ${fg("#888888")(config.apiUrl.slice(0, 40) + "...")}`,
      marginBottom: 1 
    }),
    Text({ content: "" }),
    Text({ content: "Set new API key:", fg: "#666666", marginBottom: 1 }),
    keyInput,
    Text({ content: "" }),
    Text({ 
      content: t`${fg("#333333")("Enter")} ${fg("#666666")("save")}  ${fg("#333333")("Esc")} ${fg("#666666")("back")}`,
    }),
  )
}
