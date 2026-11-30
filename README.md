# Démos it.rocks

`@itrocks/demo` est le catalogue des démos des packages it.rocks. Il est privé au sens de npm (`private: true`) et utilise Git, Node.js 24 ou supérieur et npm.

Depuis ce dossier, lancez `npm install` pour installer les dépendances communes, cloner ou mettre à jour les démos et les compiler. Servez ensuite ce dossier en HTTP et ouvrez `index.html`. Le menu charge la démo sélectionnée dans l’iframe.

## Ajouter une démo

```sh
npm run add -- edit-components
```

La commande récupère `https://github.com/itrocks-ts/<package>.git` dans `<package>/`. Le dépôt doit avoir un point d’entrée `demo/index.html`. S’il fournit un `demo/package.json`, ses `dependencies`, `devDependencies` et `optionalDependencies` sont regroupées dans le `package.json` du catalogue. Pour une dépendance commune, utilisez la même spécification ou des plages de versions dont l’une est incluse dans l’autre. Les dépendances doivent être installables sans chemin relatif au dépôt.

Le script `build` de chaque démo est lancé depuis son dossier `demo/` après l’installation. Son `node_modules` pointe vers celui du catalogue. La commande ajoute aussi le lien au menu par ordre alphabétique. Versionnez `package.json`, `package-lock.json` et `index.html` lorsque la liste ou les dépendances changent. Les clones et les dépendances installées sont ignorés par Git.

## Mettre à jour

`npm run update` synchronise tous les dépôts en avance rapide, recalcule les dépendances communes, les met à jour dans leurs plages déclarées et recompile les démos.

`npm update` lance aussi la synchronisation lorsque npm modifie `node_modules`. Utilisez `npm run update` pour récupérer les nouveautés Git même quand les modules npm sont déjà à jour.
