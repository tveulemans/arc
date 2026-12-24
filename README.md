# Arc

Track and chart your weight. One reading per day, in kg.

## Set up
1. Create a public repository `arc` and add these files. Turn on GitHub Pages (Settings, Pages, deploy from `main`, root).
2. Create a **private** repository `arc-data`, with a README so it is not empty.
3. In the app, open "Sync between devices" and paste a fine-grained token limited to `arc-data` (Contents: read and write).
4. For the APK, add the secrets `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD`, then run the "Build APK" workflow and download the artifact.

Never put readings or tokens in the public repository.

## Tests
`node --test tests/`
