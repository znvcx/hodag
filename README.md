# Hodag

[![Tests](https://github.com/znvcx/hodag/actions/workflows/tests.yml/badge.svg)](https://github.com/znvcx/hodag/actions/workflows/tests.yml) [![Dernière version](https://img.shields.io/github/v/release/znvcx/hodag?label=version)](https://github.com/znvcx/hodag/releases/latest)

Transforme un bureau Windows 11 en « rice » : fenêtres rangées en mosaïque, barre sur mesure, terminal décoré, fond animé à tes couleurs. Tout se choisit avec un aperçu en direct, sans ouvrir un fichier de configuration.

*A guided app that turns a Windows 11 desktop into a full rice (GlazeWM, YASB, Windows Terminal, animated wallpapers) with a live preview. No config files, no admin rights, one-click undo. The interface is in French.*

![Quatre des trente fonds animés](docs/fonds.gif)

| Dix ambiances complètes | Une barre à composer |
| --- | --- |
| ![Choix d'une ambiance, avec aperçu](docs/ambiances.png) | ![Réglage de la barre, avec aperçu](docs/barre.png) |

## Installer

Il faut Windows 11. Télécharge `Hodag-installation.exe` (ou `Hodag-portable.exe`, sans installation) depuis la [dernière version](https://github.com/znvcx/hodag/releases/latest). Windows peut afficher « éditeur inconnu », car l'application n'est pas signée : clique sur « Informations complémentaires », puis « Exécuter quand même ».

La colonne « Composer », à gauche, avance en sept étapes : ambiance, couleurs, fond, fenêtres, barre, terminal, installation. Elle reste là partout : un clic sur un numéro ouvre l'étape. En haut, les autres pages : « Mon bureau », « Raccourcis », « Nouveautés » et « À propos ». Rien ne change sur le PC avant « Appliquer à mon PC ».

**Pour tout changer ensuite :** le bouton « Configurer » de la barre, ou `Alt + Maj + C`, rouvre l'assistant. Les nouveaux réglages s'appliquent sans redémarrer la mosaïque : tes fenêtres restent où elles sont.

**Mises à jour :** à l'ouverture, l'application demande à GitHub s'il existe une version plus récente (rien d'autre n'est envoyé) et propose de l'installer. Le téléchargement est vérifié par son empreinte SHA-256, l'installation se fait sans fenêtre, puis l'application se rouvre. « Plus tard » laisse un bouton en haut de la fenêtre.

**Garder plusieurs styles :** chaque style appliqué est enregistré tout seul dans « Mon bureau », sous un nom au hasard que tu peux changer, et `Alt + Maj + N` passe au suivant. « Supprimer les anciens » fait le ménage en une fois, sans toucher au style en place ni à ceux que tu as nommés. Tes touches, tes règles et tes options de Windows ne changent pas.

**Si quelque chose ne marche plus :** « Mon bureau » montre ce qui ne va pas, et « Réparer » le remet en route.

**Si tu es perdu :** `Alt + Maj + E` arrête tout. Le bouton « Tout annuler » remet le bureau d'avant.

**Températures dans la barre :** si [HWCTRL](https://github.com/znvcx/HWCTRL) est présent sur le PC, l'étape Barre propose d'afficher la température du processeur et de la carte graphique à côté de leur utilisation. Hodag ne les lit pas lui-même, car il faut des droits administrateur ; si HWCTRL est fermé, un tiret les remplace.

## La barre magique

![La barre magique : « verrou » propose de verrouiller le PC](docs/barre-magique.png)

`Alt + Espace`, quelques lettres, `Entrée`. Une seule liste réunit :

- les applis : `chrome` ;
- les actions : `verrouiller`, `éteindre` (avec confirmation), `capture`, `corbeille`, `réglages du son`, `configurer`… ;
- les calculs : `12*7+1`, puis `Entrée` pour copier le résultat ;
- les fenêtres déjà ouvertes, pour y revenir ;
- le web, quand rien d'autre ne correspond.

Avec un préfixe et une espace : `/` cherche un fichier, `!` ferme un programme, `@` ouvre un réglage de Windows, `:` trouve un émoji. C'est le lanceur de YASB, configuré par Hodag ; il a besoin du bouton « Recherche » dans la barre. Une partie de ses textes reste en anglais.

## Les raccourcis

![L'aide-mémoire des raccourcis](docs/raccourcis.png)

`Alt + F1`, ou le bouton clavier de la barre, affiche l'aide-mémoire. Le même geste, `Échap` ou un clic à côté le referme.

Toutes les touches se changent dans l'onglet « Raccourcis » :

- **la touche principale**, qui emmène tous les raccourcis d'un coup : `Alt`, `Ctrl + Alt` (les touches de gauche, AltGr continue d'écrire) ou `Windows + Alt` ;
- **chaque raccourci**, d'un clic, puis en appuyant sur les nouvelles touches. Deux raccourcis ne peuvent pas partager les mêmes.

Les touches citées dans cette page sont celles d'origine.

## Ce que l'application installe

| Outil | Rôle |
| --- | --- |
| [GlazeWM](https://github.com/glzr-io/glazewm) | range les fenêtres, comme i3 sous Linux |
| [YASB](https://github.com/amnweb/yasb) | la barre, la recherche d'applis, le menu d'arrêt |
| [fastfetch](https://github.com/fastfetch-cli/fastfetch) | la fiche du PC dans le terminal |
| [btop](https://github.com/aristocratos/btop4win) | le moniteur système (facultatif) |

Les versions sont figées et leur empreinte SHA-256 est vérifiée. Tout va dans `%LOCALAPPDATA%\Hodag`, sans droits administrateur. Les réglages sont écrits aux emplacements habituels (`~/.glzr/glazewm`, `~/.config/yasb`) après sauvegarde de ce qui s'y trouvait.

## Le compagnon : fond animé, mode jeu, écran OLED, fenêtres sur deux lignes ou à la souris

`Hodag.exe --fond` reste en arrière-plan. Il dessine le fond en continu, entre l'image fixe et les icônes du bureau. Il lit `%LOCALAPPDATA%\Hodag\fond.json`, suit les bureaux de GlazeWM pour faire glisser le décor, dessine moitié moins d'images quand tes fenêtres n'en laissent voir que des bandes, baisse sa finesse si la carte graphique peine, et se met en pause quand des fenêtres couvrent tout l'écran (sur tous les écrans si c'est un jeu ou une vidéo en plein écran), quand la session est verrouillée ou sur batterie. En cas de panne il s'efface et l'image fixe reste ; la raison est notée dans `fond.log`.

**Mode jeu.** Quand un jeu passe en plein écran, GlazeWM se met en pause, les barres se cachent et le fond s'arrête ; tout revient quand tu en sors. Un jeu est reconnu s'il est connu de Windows, s'il est rangé par une boutique (Steam, Epic, EA…) ou si une règle le dit. Seul le nom du programme est lu.

**Fenêtres sur deux lignes.** En option (« Composer », étape Fenêtres). GlazeWM ne sait qu'aligner : le compagnon écoute ses événements et déplace les fenêtres pour en mettre deux par colonne (`src/shared/arrange.js`, partagé avec l'aperçu). Il n'intervient que si une fenêtre arrive ou part, ce que tu déplaces à la main reste en place.

**Fenêtres à la souris.** Touche principale (`Alt`) enfoncée, un clic n'importe où dans une fenêtre permet de la tirer ; les autres font de la place et une zone colorée montre où elle ira. Où que tu lâches, elle se range à la place la plus proche, y compris sur un autre écran. Près d'un bord, elle prend tout ce côté. Une fenêtre flottante reste où tu la poses. Le compagnon calcule les places possibles d'après les règles de GlazeWM (`src/shared/tiling.js`), puis lui demande celle que tu as choisie (`src/fond/drop.js`). Il n'écoute la souris que tant que la touche est tenue, jamais pendant un jeu. Se désactive à l'étape Fenêtres.

**Écran OLED.** En option, la barre se décale d'un pixel par minute et s'éteint après 5 minutes sans clavier ni souris.

Les scènes sont dans `src/shared/scenes.js` (dessin, plan par plan), `live.js` et `shader.js` (mouvement). Les autres fonds sont calculés en direct par la carte graphique, une petite fonction par scène, dans `src/shared/patterns.js`.

## Limites connues

- Au changement de bureau, les fenêtres apparaissent d'un coup : GlazeWM n'a pas de transition. Seuls la barre et le fond glissent.
- Les fenêtres lancées en administrateur peuvent échapper au rangement.
- Lively et Wallpaper Engine cachent le fond de Hodag : l'application prévient.
- Après « Tout annuler », un diaporama ou « Windows à la une » se réactive à la main dans les Paramètres.

## Nouveautés

Voir [CHANGELOG.md](CHANGELOG.md), ou le bouton « Nouveautés » dans l'application.

## Crédits

Les thèmes de couleurs connus viennent de [iTerm2-Color-Schemes](https://github.com/mbadolato/iTerm2-Color-Schemes) (licence MIT, voir `assets/LICENSE-themes.txt`) et restent l'œuvre de leurs auteurs.

## Développer

Il faut Node.js 24 ou plus récent.

```
npm install
npm start        # l'application
npm run essai    # la même, dans un faux profil : Windows n'est pas modifié
npm run fond     # le lecteur de fond animé seul
npm test
npm run build    # crée les exécutables dans dist/
```

- `src/shared/` : la description d’un rice et ses bornes (`model.js`), les ambiances, les palettes, les dessins du terminal (`logos.js`, `ascii.js`), les raccourcis et les fonds.
- `src/engine/generate/` : le rice devient des fichiers de configuration, un module par logiciel.
- `src/engine/` : le déroulé (`engine.js`), les téléchargements vérifiés (`tools.js`), les mises à jour (`update.js`) et l’accès à Windows (`windows.js`, `system.ps1`).
- `src/fond/` : le compagnon (`games.js` pour les jeux, `oled.js` pour l'écran, `desktop.js` pour Windows).
- `src/aide/` : l'aide-mémoire des raccourcis (`Hodag.exe --raccourcis`).
- `src/ui/` : l’interface, une étape par module, l’aperçu (`preview*.js`) et la mosaïque simulée (`wm.js`).

Pour changer la version d'un outil : mettre à jour `TOOLS` dans `tools.js` (adresse, taille, empreinte) et, pour YASB, remplacer `test/yasb-schema.json`.

Chaque modification visible ajoute son entrée au journal : `node scripts/changelog.mjs "Résumé simple"`. Active le contrôle automatique après un clone avec `git config core.hooksPath .githooks`. La marche à suivre pour publier une version est dans [CLAUDE.md](CLAUDE.md).

## Licence et remerciements

Code sous licence [MIT](LICENSE). Les polices gardent la leur, voir `assets/fonts`. `test/yasb-schema.json` vient de [YASB](https://github.com/amnweb/yasb). Hodag ne fait que réunir et configurer le travail des projets cités plus haut : merci à leurs auteurs.
