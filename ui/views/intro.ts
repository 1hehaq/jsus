import { Box, Text, t, bold, fg } from "@opentui/core"
import { BANNER } from "../lib/banner"

export function renderIntro(): any {
  return Box(
    {
      width: "100%",
      height: "100%",
      flexDirection: "column",
      justifyContent: "center",
      alignItems: "center",
    },
    Text({ content: BANNER, fg: "#E89500" }),
    Text({ content: "i scan secrets in JavaScript for you <3", fg: "#888888" }),
    Text({ content: "" }),
    Text({ content: "Press Enter to start", fg: "#666666" }),
  )
}
