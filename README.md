# it.rocks demos

`@itrocks/demo` is the demo catalogue for it.rocks packages. The catalogue is marked as private in npm (`private: true`) and requires Git, Node.js 24 or later, and npm.

Run `npm install` from this directory to install the shared dependencies, clone or update the demo repositories, and build the demos. Serve this directory over HTTP and open `index.html`. For demos with a server, run `npm start` under a process supervisor and configure the HTTP server to forward the required routes. The menu loads the selected demo in the iframe.

## Add a demo

```sh
npm run add -- edit-components
```

The command fetches `https://github.com/itrocks-ts/<package>.git` into `<package>/`. The repository must have a `demo/index.html` entry point. If it provides a `demo/package.json`, the catalogue merges its `dependencies`, `devDependencies`, and `optionalDependencies` into its own `package.json`. For a shared dependency, use the same version specifier or version ranges where one is a subset of the other. Dependencies must be installable without paths relative to the demo repository.

The catalogue runs `build:demo` from the repository root when available, or `build` from `demo/`. It installs the repository’s own dependencies when a root demo script is used, and links the shared `node_modules` for demo manifests that declare dependencies and demos that use only subfolder scripts. The add command adds the demo link to the menu in alphabetical order. Commit `package.json`, `package-lock.json`, and `index.html` when the demo list or dependencies change. Git ignores the cloned repositories and installed dependencies.

## Update demos

`npm run update` synchronizes all demo repositories using fast-forward-only pulls, recalculates the shared dependencies, updates them within their declared ranges, and rebuilds the demos.

`npm update` also triggers synchronization when npm changes `node_modules`. Use `npm run update` to pull Git changes even when the npm dependencies are already up to date.

## Deploy the catalogue

Initialize the site's Git submodules recursively, then run `npm ci --include=dev` in this directory. The install updates the demo clones and builds them. Demos tracked as Git submodules use their pinned checkouts. Restart the catalogue’s process supervisor after a successful build. `npm start` runs `start:demo` from each repository root when available, or `start` from `demo/`.

The sync demo's dashboard listens on `127.0.0.1:3001` by default. On it.rocks, Apache forwards `/demo/sync/` to that server and upgrades `/@itrocks/sync` to WebSocket. The site repository contains the crafter.fr deployment script, systemd unit and Apache include.

Use `git submodule add --force <repository-url> <package>` to track a demo as a submodule. The catalogue ignores package directories by default.
