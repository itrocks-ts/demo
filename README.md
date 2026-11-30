# it.rocks demos

`@itrocks/demo` is the demo catalogue for it.rocks packages. The catalogue is marked as private in npm (`private: true`) and requires Git, Node.js 24 or later, and npm.

Run `npm install` from this directory to install the shared dependencies, clone or update the demo repositories, and build the demos. Then serve this directory over HTTP and open `index.html`. The menu loads the selected demo in the iframe.

## Add a demo

```sh
npm run add -- edit-components
```

The command fetches `https://github.com/itrocks-ts/<package>.git` into `<package>/`. The repository must have a `demo/index.html` entry point. If it provides a `demo/package.json`, the catalogue merges its `dependencies`, `devDependencies`, and `optionalDependencies` into its own `package.json`. For a shared dependency, use the same version specifier or version ranges where one is a subset of the other. Dependencies must be installable without paths relative to the demo repository.

After installation, the catalogue runs each demo’s `build` script from its `demo/` directory, if the script is defined. The demo’s `node_modules` links to the catalogue’s `node_modules`. The command also adds the demo link to the menu in alphabetical order. Commit `package.json`, `package-lock.json`, and `index.html` when the demo list or dependencies change. Git ignores the cloned repositories and installed dependencies.

## Update demos

`npm run update` synchronizes all demo repositories using fast-forward-only pulls, recalculates the shared dependencies, updates them within their declared ranges, and rebuilds the demos.

`npm update` also triggers synchronization when npm changes `node_modules`. Use `npm run update` to pull Git changes even when the npm dependencies are already up to date.

## Deploy the catalogue

Initialize the site's Git submodules recursively, then run `npm ci --include=dev` in this directory. The install builds the demos listed in `package.json` and uses the pinned checkout for any demo tracked as a Git submodule.

Use `git submodule add --force <repository-url> <package>` to track a demo as a submodule. The catalogue ignores package directories by default.
