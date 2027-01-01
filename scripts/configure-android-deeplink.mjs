import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
const manifest = await readFile(manifestPath, "utf8");

if (manifest.includes('android:scheme="com.vortexbk.texchat"')) {
  console.log("TEX CHAT OAuth deep link is already configured.");
} else {
  const intentFilter = `
        <intent-filter>
            <action android:name="android.intent.action.VIEW" />
            <category android:name="android.intent.category.DEFAULT" />
            <category android:name="android.intent.category.BROWSABLE" />
            <data android:scheme="com.vortexbk.texchat" android:host="login-callback" />
        </intent-filter>
`;
  if (!manifest.includes("</activity>")) {
    throw new Error("Could not find the MainActivity closing tag in AndroidManifest.xml");
  }
  const updated = manifest.replace("</activity>", `${intentFilter}    </activity>`);
  await writeFile(manifestPath, updated, "utf8");
  console.log("Configured com.vortexbk.texchat://login-callback for TEX CHAT.");
}
