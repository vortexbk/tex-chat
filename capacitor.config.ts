import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vortexbk.texchat",
  appName: "TEX CHAT",
  webDir: "dist",
  server: {
    url: "https://vortexbk.github.io/tex-chat/",
    cleartext: false,
    allowNavigation: [
      "vortexbk.github.io",
      "*.supabase.co",
      "*.googleapis.com",
      "fonts.googleapis.com",
      "fonts.gstatic.com"
    ]
  }
};

export default config;
