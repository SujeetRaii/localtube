LOCALTUBE — QUICK START
=======================

1. Extract this ZIP file.
2. Open the extracted "LocalTube" folder in Visual Studio Code.
3. Open Terminal > New Terminal in VS Code.
4. Make sure the terminal is in this folder (the folder containing package.json).
5. Run:

     npm install

6. When installation finishes, run:

     npm run dev

7. Open the local address printed in the terminal, usually:
     http://localhost:5173/

To create a production build:
     npm run build

NOTES
-----
- This project uses React, TypeScript, Vite, Tailwind CSS v4, and Lucide React.
- Video files are selected locally in your browser; you do not need to upload
  your video files to a server.
- Keep the terminal running while using the app. Press Ctrl+C to stop Vite.
- If npm reports ECONNRESET, retry "npm install" after checking your
  internet connection.

TOUCH CONTROLS IN THE PROVIDED SOURCE
--------------------------------------
- Double-tap anywhere on the video toggles 2x playback speed.
- Vertical swipe on the right side does not adjust volume.
