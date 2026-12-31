import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.vortexbk.texchat",
  appName: "TEX CHAT",
  webDir: "dist",
  server: {
    url: "https://tex-chat.vercel.app",
    cleartext: false,
    allowNavigation: [
      "tex-chat.vercel.app",
      "*.vercel.app",
      "*.supabase.co",
      "*.googleapis.com",
      "accounts.google.com",
      "fonts.googleapis.com",
      "fonts.gstatic.com"
    ]
  },
  android: {
    allowMixedContent: false
  }
};

export default config;
