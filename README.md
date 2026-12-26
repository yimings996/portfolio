# Yiming Shao · Portfolio

My personal site, built with HTML, CSS, and vanilla JavaScript. It includes a small Raft simulator, a procedurally generated landscape, and links to my engineering work.

[Résumé](dist/assets/Yiming_Shao_Resume.pdf) · [Go implementation of Raft](https://github.com/yimings996/raft-key-value-store/blob/master/src/github.com/cmu440/raft/raft.go) · [LinkedIn](https://www.linkedin.com/in/yiming-shao/)

![Homepage with the point-cloud landscape](docs/homepage.jpg)

## Run locally

Serve the static files from the repository root with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory dist
```

Open [localhost:8000](http://localhost:8000). The site needs no build step or API keys. Any static server that serves ES modules will work.

## Try a leader failure

Open [Selected projects](http://localhost:8000/#projects) and select **Fail leader**. Two nodes remain online, so the cluster can still commit a **Write**. Fail the new leader and the remaining node loses quorum. **Restore** brings the replicas back and synchronizes their logs.

![Two replicas committing a value after a leader failure](docs/raft.jpg)

The browser model treats each step as a completed round. It skips RPC timing and in-flight entries. The [state transitions](dist/cluster.mjs) run separately from the [diagram and controls](dist/raft.js). The Go project linked above implements the protocol itself.

Run the tests with Node.js 20 or newer.

```sh
node --test test/cluster.test.mjs
```

## How the terrain works

[The renderer](dist/hero.js) samples a height field from front to back. It keeps a skyline for each column to hide points behind nearer ridges. Resizing rebuilds the cached terrain. During animation, a narrow band of contours lights up across that surface. Motion pauses offscreen and respects reduced-motion preferences.

[Inter](dist/assets/inter-OFL.txt) and [IBM Plex Mono](dist/assets/plex-OFL.txt) are served locally. See the [icon credits](dist/assets/skill-icons/ATTRIBUTION.txt) for third-party assets.
