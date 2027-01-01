import { readFile, writeFile } from "node:fs/promises";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest = await readFile(manifestPath, "utf8");
let changed = false;

const permissions = [
  "android.permission.INTERNET",
  "android.permission.RECORD_AUDIO",
  "android.permission.CAMERA",
  "android.permission.MODIFY_AUDIO_SETTINGS"
];

for (const permission of permissions) {
  const entry = `    <uses-permission android:name="${permission}" />`;
  if (!manifest.includes(`android:name="${permission}"`)) {
    const applicationTag = manifest.indexOf("<application");
    if (applicationTag < 0) throw new Error("Could not find the Android application tag.");
    manifest = manifest.slice(0, applicationTag) + entry + "\n    " + manifest.slice(applicationTag);
    changed = true;
  }
}

if (!manifest.includes('android:scheme="com.vortexbk.texchat"')) {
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
  manifest = manifest.replace("</activity>", `${intentFilter}    </activity>`);
  changed = true;
}

if (changed) {
  await writeFile(manifestPath, manifest, "utf8");
  console.log("Configured TEX CHAT Android camera, microphone, network, and OAuth callback permissions.");
} else {
  console.log("TEX CHAT Android permissions and OAuth callback are already configured.");
}
