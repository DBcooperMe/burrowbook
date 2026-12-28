# Burrowbook

A notes app where every note grows into a plant.

![Burrowbook on a Mac: a list of notes, a floating garden and the editor](images/burrowbook-mac.jpg)

**[Open Burrowbook in your browser](https://dbcooperme.github.io/burrowbook/)**

## Get it

| Your device | What to do |
| --- | --- |
| **Windows PC** | Open [Burrowbook](https://dbcooperme.github.io/burrowbook/) in Edge or Chrome and press **Install on this computer**. It gets its own window and works without internet. |
| **Mac** | Download [Burrowbook-Mac.zip](download/Burrowbook-Mac.zip) (macOS 13 or later), unzip it and open the app. The first time, allow it in System Settings under Privacy & Security. |
| **Android** | On the way. |

## What it does

- **Notes become plants.** There are six kinds, and the more you write, the taller they grow.
- **It notices dates.** Type "kal Neha ko birthday wish karna hai" or "call mom tomorrow at 6pm" and it offers a reminder for the right time.
- **Reminders are jokes,** in Hinglish or English.
- **Someone lives there.** Tuck the mole writes while you type, waters the plants and naps. Tick the last box on a checklist and he throws a party.
- **Everything else you expect:** headings, lists, checklists, search, pins, undo, export, and a compost heap for deleted notes.
- **It stays with you.** No account, no ads, no tracking. Notes are saved on your own device.

<p>
<img src="images/burrowbook-garden.jpg" width="32%" alt="The garden above a list of notes on a phone">
<img src="images/burrowbook-jokes.jpg" width="32%" alt="Two reminders written as jokes in Hinglish">
<img src="images/burrowbook-remind.jpg" width="32%" alt="A reminder offered while a note is being typed">
</p>

## How it is made

Plain JavaScript with no libraries. The garden, the characters and the light on them are drawn by a small WebGL renderer in [`docs/gl.js`](docs/gl.js), and every block model is built in code in [`docs/models.js`](docs/models.js). The music and sounds are generated as you listen, in [`docs/audio.js`](docs/audio.js).

In a browser, reminders appear while Burrowbook is open. Any you missed are shown the next time you open it.
