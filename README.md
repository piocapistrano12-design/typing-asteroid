# Typing Asteroid

Asteroids are falling on Earth, and each one carries a word. Type the word exactly to fire your plasma cannon.

![A level in the red desert, with three asteroids falling and a keyboard that shows the next key](docs/play.jpg)

**[Play it in your browser](https://typing-asteroid.vercel.app)**

## Download

Get the newest version from [Releases](https://github.com/piocapistrano12-design/typing-asteroid/releases/latest).

- **Windows:** download `Typing-Asteroid-Windows.exe` and open it. There is nothing to install.
- **Mac:** download `Typing-Asteroid-Mac.dmg`, open it, and drag the game to Applications. It works on Apple and Intel Macs.
The apps are not signed with a paid certificate, so your computer warns you the first time.

- On Windows, choose **More info**, then **Run anyway**.
- On a Mac, try to open the game once. Then go to System Settings, Privacy & Security, and choose **Open Anyway**.

## How to play

- Type the first letter of a word to aim at it, then finish the word. Big and small letters matter.
- Press Backspace to let go of an asteroid and choose another.
- Type well to fill the Nova bar, then press Enter to push everything back.
- Press Esc to pause. On Windows, press F11 for full screen.

### Modes

- **Levels:** 40 levels, 10 each in Easy, Medium, Hard and Insane. Finish one difficulty to open the next. Each one ends with its own boss.
- **Endless:** starts near your own speed and never stops getting faster.
- **Daily mission:** 50 asteroids with the same words for everyone, new every day.
- **Practice:** train the keys you miss most, one part of the keyboard, or your own pasted words. You cannot lose here.

### Special asteroids

| Asteroid | What it does |
| --- | --- |
| Supply crate | Gives a shield, a freeze, a full Nova or double points |
| Gold | Five times the points, and repairs one shield |
| Bomb | Takes nearby asteroids with it |
| Twin | Breaks into two small ones |
| Comet | A short word, but very fast |
| Armoured | Needs two words |

Stars from the levels unlock new cannons. The Stats page shows your speed over time and which keys need practice. The game saves your progress on your own computer.

![The start screen, with the four difficulties](docs/menu.jpg)

## Build it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

```
npm install
npm start
npm test
npm run dist
```

`npm run dist` makes the app for the computer you run it on. The game itself is plain HTML, CSS and JavaScript in `game/`, and Vercel puts that folder online after every push. To make a new release, raise the version in `package.json`, then run **Build apps** in the Actions tab. GitHub builds both apps and adds them to Releases.

The fonts are Dela Gothic One and Atkinson Hyperlegible, under the SIL Open Font License (see `game/fonts`).
