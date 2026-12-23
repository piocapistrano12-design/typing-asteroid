# Typing Asteroid

Asteroids are falling on Earth, and each one carries a word. Type the word exactly to fire your plasma cannon.

![A level in the red desert, with three asteroids falling and a keyboard that shows the next key](docs/play.jpg)

## Download

Get the newest version from [Releases](https://github.com/piocapistrano12-design/typing-asteroid/releases/latest).

- **Windows:** download `Typing-Asteroid-Windows.exe` and open it. There is nothing to install.
- **Mac:** download `Typing-Asteroid-Mac.dmg`, open it, and drag the game to Applications. It works on Apple and Intel Macs.
- **Any browser:** press Code, then Download ZIP. Unzip it and open `game/index.html`.

The apps are not signed with a paid certificate, so your computer warns you the first time.

- On Windows, choose **More info**, then **Run anyway**.
- On a Mac, try to open the game once. Then go to System Settings, Privacy & Security, and choose **Open Anyway**.

## How to play

- Type the first letter of a word to aim at it, then finish the word. Big and small letters matter.
- Press Backspace to let go of an asteroid and choose another.
- Type well to fill the Nova bar, then press Enter to push everything back.
- Press Esc to pause. On Windows, press F11 for full screen.

There are 40 levels: 10 each in Easy, Medium, Hard and Insane. Finish one difficulty to open the next. The game saves the levels you finish.

![The start screen, with the four difficulties](docs/menu.jpg)

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
npm test
npm run dist
```

`npm run dist` makes the app for the computer you run it on. The game itself is plain HTML, CSS and JavaScript in `game/`. To make a new release, raise the version in `package.json`, then run **Build apps** in the Actions tab. GitHub builds both apps and adds them to Releases.

The fonts are Dela Gothic One and Atkinson Hyperlegible, under the SIL Open Font License (see `game/fonts`).
