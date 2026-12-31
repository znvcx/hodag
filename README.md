# Hodag

[![Tests](https://github.com/znvcx/hodag/actions/workflows/tests.yml/badge.svg)](https://github.com/znvcx/hodag/actions/workflows/tests.yml) [![Dernière version](https://img.shields.io/github/v/release/znvcx/hodag?label=version)](https://github.com/znvcx/hodag/releases/latest)

**Ton bureau Windows 11, méconnaissable en quelques clics.** Des fenêtres qui se rangent toutes seules, une barre à ton goût, un fond animé, et les mêmes couleurs partout. Tu choisis en images, tu vois le résultat avant de l'appliquer, et un bouton remet ton bureau d'avant.

![Un même bureau, découpé en cinq ambiances : ville sous la pluie, soleil synthwave, rizières, courants orange et carte claire](docs/hodag.webp)

### [Télécharger Hodag pour Windows 11](https://github.com/znvcx/hodag/releases/latest/download/Hodag-installation.exe)

Gratuit, libre, sans compte ni droits administrateur. Il existe aussi une [version portable](https://github.com/znvcx/hodag/releases/latest/download/Hodag-portable.exe), sans installation.

*A guided app that turns a Windows 11 desktop into a full rice (GlazeWM, YASB, Windows Terminal, animated wallpapers) with a live preview. No config files, no admin rights, one-click undo. The interface is in French.*

## De quoi ton bureau peut avoir l'air

| | |
| --- | --- |
| ![Soleil synthwave, barre en blocs de couleur](docs/bureau-arcade.webp) | ![Galaxie en spirale, barre en îlots](docs/bureau-galaxie.webp) |
| ![Planète à anneaux rouges sur fond noir](docs/bureau-vide.webp) | ![Pluie de pétales, barre en pilules](docs/bureau-petales.webp) |
| ![Ville sous la pluie, la nuit](docs/bureau-averse.webp) | ![Montagnes dans la brume, barre en bas](docs/bureau-refuge.webp) |

Ces images viennent de l'aperçu de l'application, avec des données d'exemple. L'aperçu suit les mêmes tailles, les mêmes couleurs et les mêmes règles que le bureau installé.

Un bureau entièrement personnalisé s'appelle un « rice ». D'habitude, il demande des heures et des fichiers de réglages obscurs. Avec Hodag, tu pars d'une des dix ambiances et tu changes ce que tu veux. En panne d'idées ? « Surprends-moi » en tire une au hasard.

## Ce que tu peux faire

### Partir d'un bureau complet

![L'étape Ambiance, avec l'aperçu du bureau à droite](docs/etape-ambiance.webp)

Dix ambiances prêtes à l'emploi, puis neuf étapes numérotées : ambiance, couleurs, fond, fenêtres, barre, terminal, moniteur, fichiers, installation. L'aperçu réagit à chaque choix. Rien ne change sur ton PC avant « Appliquer à mon PC ».

### Choisir tes couleurs, ou les prendre dans une image

![L'étape Couleurs, avec un thème japonais](docs/etape-couleurs.webp)

- Plus de cent thèmes, sombres ou clairs : Catppuccin, Tokyo Night, Gruvbox, Nord, Kanagawa, et d'autres créés pour Hodag.
- Chaque couleur se change d'un clic, sans toucher aux autres.
- Donne une photo : Hodag en tire plusieurs thèmes, faits de ses vraies teintes.
- Le thème s'applique d'un coup au fond, à la barre, au terminal, aux bordures et à Windows.

### Animer ton fond d'écran

![Les trente fonds de Hodag](docs/fonds.webp)

Trente fonds dessinés à la taille de ton écran et avec tes couleurs : dunes, aurore, galaxie, lucioles, fond marin, vitrail… Tous bougent. Tu peux aussi garder ta propre image.

![Quatre fonds en mouvement](docs/fonds.gif)

Le fond ménage ton PC : il s'arrête quand tes fenêtres le cachent, pendant un jeu, quand la session est verrouillée ou sur batterie.

### Accorder le reste de Windows

À la dernière étape, si tu le veux : un pointeur de souris à tes couleurs, et ton fond d'écran sur l'écran de verrouillage. Décoche l'option et applique : les tiens reviennent.

### Laisser tes fenêtres se ranger

- Chaque nouvelle fenêtre prend sa place à côté des autres, sur une ou deux lignes.
- Neuf bureaux, accessibles avec `Alt + 1` à `Alt + 9`.
- `Alt` et la souris suffisent pour déplacer une fenêtre : les autres s'écartent, et une zone colorée montre où elle ira.
- Des règles par application : toujours détachée, toujours sur le bureau 3, laissée tranquille…
- Tu préfères tes fenêtres classiques ? Désactive le rangement et garde seulement le décor.

### Composer ta barre

![L'étape Barre, avec une barre en pilules en bas de l'écran](docs/etape-barre.webp)

Cinq formes et 25 éléments à glisser où tu veux : bureaux, applis ouvertes, musique, visualiseur, météo, volume, micro, Wi-Fi, Bluetooth, notifications, minuteur, tâches, processeur, mémoire, carte graphique, réseau, batterie… Tu règles sa place, sa couleur et sa transparence. Un deuxième écran peut avoir sa propre barre et son propre fond.

### Décorer ton terminal

![L'étape Terminal, avec un trou noir en pixels](docs/etape-terminal.webp)

Le terminal s'ouvre sur une fiche de ton PC et un dessin à choisir parmi 81 : renard, planète, torii, fusée, manette… ou sur ta propre image, changée en mosaïque de pixels. Ajoute la transparence, ou l'effet écran cathodique.

### Composer ton moniteur système

![L'étape Moniteur, avec ses quatre modèles et l'aperçu de btop](docs/etape-moniteur.webp)

`Alt + G` ouvre [btop](https://github.com/aristocratos/btop4win), qui montre en direct ce que fait ton PC. Choisis ce qu'il affiche (processeur, mémoire, disques, réseau, programmes), à quelle place, avec quel style de graphiques et quelles couleurs. Quatre modèles servent de point de départ. Les autres réglages de btop restent dans son propre menu, avec `Échap`.

### Choisir ton explorateur de fichiers

Garde celui de Windows, ou prends [Yazi](https://github.com/sxyazi/yazi) : tes dossiers en colonnes dans le terminal, à tes couleurs, avec l'aperçu des images. Il se pilote au clavier, et ses touches s'ajoutent à l'aide-mémoire. Ou [superfile](https://github.com/yorukot/superfile) : des panneaux côte à côte, avec tes disques à gauche. Ou [Sigma](https://github.com/aleksey-hoffman/sigma-file-manager) : une vraie application en français, à la souris, à tes couleurs. L'explorateur de Windows reste disponible.

### Changer d'avis

- **Plusieurs styles :** chaque style appliqué est enregistré tout seul dans « Mon bureau », et `Alt + Maj + N` passe au suivant. Tes touches, tes règles et tes options de Windows ne changent pas. « Supprimer les anciens » fait le ménage en une fois, sans toucher au style en place ni à ceux que tu as nommés.
- **Annuler le dernier changement** remet ton bureau précédent.
- **Tout annuler** remet Windows comme avant Hodag. Ton bureau d'origine est sauvegardé avant la première modification.
- **Partager :** exporte ton style dans un fichier `.riz`, ou ouvre celui d'un ami.

### Jouer tranquille

Quand un jeu passe en plein écran, les raccourcis, la barre et le fond se mettent en pause. Tout revient quand tu en sors. Pour un écran OLED, la barre peut se décaler peu à peu et s'éteindre en ton absence.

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

![L'aide-mémoire des raccourcis](docs/raccourcis.webp)

`Alt + F1`, ou le bouton clavier de la barre, affiche l'aide-mémoire. Le même geste, `Échap` ou un clic à côté le referme.

Toutes les touches se changent dans la page « Raccourcis » :

- **la touche principale**, qui emmène tous les raccourcis d'un coup : `Alt`, `Ctrl + Alt` (les touches de gauche, AltGr continue d'écrire) ou `Windows + Alt` ;
- **chaque raccourci**, d'un clic, puis en appuyant sur les nouvelles touches. Deux raccourcis ne peuvent pas partager les mêmes.

Les touches citées dans cette page sont celles d'origine.

## Installer

1. Télécharge [Hodag-installation.exe](https://github.com/znvcx/hodag/releases/latest/download/Hodag-installation.exe). Il faut Windows 11.
2. Lance-le. Windows peut afficher « éditeur inconnu », car l'application n'est pas signée : clique sur « Informations complémentaires », puis « Exécuter quand même ». Les empreintes SHA-256 sont dans les [notes de version](https://github.com/znvcx/hodag/releases/latest).
3. Choisis une ambiance, change ce que tu veux, puis « Appliquer à mon PC » à la dernière étape.

**Pour tout changer ensuite :** le bouton « Configurer » de la barre, ou `Alt + Maj + C`, rouvre Hodag. Les nouveaux réglages s'appliquent sans déranger tes fenêtres.

**Mises à jour :** à l'ouverture, l'application demande à GitHub s'il existe une version plus récente (rien d'autre n'est envoyé) et propose de l'installer. Le téléchargement est vérifié par son empreinte SHA-256.

**Si quelque chose ne marche plus :** « Mon bureau » montre ce qui ne va pas, et « Réparer » le remet en route.

**Si tu es perdu :** `Alt + Maj + E` arrête tout et te rend des fenêtres normales. « Tout annuler » remet le bureau d'avant.

**Tes données :** ni compte, ni publicité, ni traceur. Si tu l'acceptes, Hodag signale seulement qu'il est utilisé (voir « Participation »). La météo et la recherche web passent par leurs propres services, seulement si tu t'en sers.

**Températures dans la barre :** si [HWCTRL](https://github.com/znvcx/HWCTRL) est présent sur le PC, l'étape Barre propose d'afficher la température du processeur et de la carte graphique à côté de leur utilisation. Hodag ne les lit pas lui-même, car il faut des droits administrateur ; si HWCTRL est fermé, un tiret les remplace.

## Ce que l'application installe

| Outil | Rôle |
| --- | --- |
| [GlazeWM](https://github.com/glzr-io/glazewm) | range les fenêtres, comme i3 sous Linux |
| [YASB](https://github.com/amnweb/yasb) | la barre, la recherche d'applis, le menu d'arrêt |
| [fastfetch](https://github.com/fastfetch-cli/fastfetch) | la fiche du PC dans le terminal |
| [btop](https://github.com/aristocratos/btop4win) | le moniteur système (facultatif) |
| [Yazi](https://github.com/sxyazi/yazi) | l'explorateur de fichiers dans le terminal (facultatif) |
| [superfile](https://github.com/yorukot/superfile) | un autre explorateur dans le terminal, en panneaux (facultatif) |
| [Sigma](https://github.com/aleksey-hoffman/sigma-file-manager) | un explorateur de fichiers en fenêtre (facultatif) |

Les versions sont figées et leur empreinte SHA-256 est vérifiée. Ces outils vont dans `%LOCALAPPDATA%\Hodag`, sans droits administrateur. La police choisie est installée pour ton compte seulement, et le profil du terminal est ajouté à Windows Terminal. Les réglages sont écrits aux emplacements habituels (`~/.glzr/glazewm`, `~/.config/yasb`) après sauvegarde de ce qui s'y trouvait.

## Le compagnon : fond animé, mode jeu, écran OLED, fenêtres sur deux lignes ou à la souris

`Hodag.exe --fond` reste en arrière-plan. Il dessine le fond en continu, entre l'image fixe et les icônes du bureau. Il lit `%LOCALAPPDATA%\Hodag\fond.json`, suit les bureaux de GlazeWM pour faire glisser le décor, dessine moitié moins d'images quand tes fenêtres n'en laissent voir que des bandes, baisse sa finesse si la carte graphique peine, et se met en pause quand des fenêtres couvrent tout l'écran (sur tous les écrans si c'est un jeu ou une vidéo en plein écran), quand la session est verrouillée ou sur batterie. En cas de panne il s'efface et l'image fixe reste ; la raison est notée dans `fond.log`.

**Mode jeu.** Quand un jeu passe en plein écran, GlazeWM se met en pause, les barres se cachent et le fond s'arrête ; tout revient quand tu en sors. Un jeu est reconnu s'il est connu de Windows, s'il est rangé par une boutique (Steam, Epic, EA…), s'il prend l'écran en exclusivité ou si une règle le dit. Seul le nom du programme est lu.

**Fenêtres sur deux lignes.** En option (« Composer », étape Fenêtres). GlazeWM ne sait qu'aligner : le compagnon écoute ses événements et déplace les fenêtres pour en mettre deux par colonne (`src/shared/arrange.js`, partagé avec l'aperçu). Il n'intervient que si une fenêtre arrive ou part, ce que tu déplaces à la main reste en place.

**Fenêtres à la souris.** Touche principale (`Alt`) enfoncée, un clic n'importe où dans une fenêtre permet de la tirer ; les autres font de la place et une zone colorée montre où elle ira. Où que tu lâches, elle se range à la place la plus proche, y compris sur un autre écran. Près d'un bord, elle prend tout ce côté. Une fenêtre flottante reste où tu la poses. Le compagnon calcule les places possibles d'après les règles de GlazeWM (`src/shared/tiling.js`), puis lui demande celle que tu as choisie (`src/fond/drop.js`). Il n'écoute la souris que tant que la touche est tenue, jamais pendant un jeu. Se désactive à l'étape Fenêtres.

**Écran OLED.** En option, la barre se décale d'un pixel par minute et s'éteint après 5 minutes sans clavier ni souris.

Les scènes sont dans `src/shared/scenes.js` (dessin, plan par plan), `live.js` et `shader.js` (mouvement). Les autres fonds sont calculés en direct par la carte graphique, une petite fonction par scène, dans `src/shared/patterns.js`.

## Limites connues

- Au changement de bureau, les fenêtres apparaissent d'un coup : GlazeWM n'a pas de transition. Seuls la barre et le fond glissent.
- Les fenêtres lancées en administrateur peuvent échapper au rangement.
- Lively et Wallpaper Engine cachent le fond de Hodag : l'application prévient.
- Le moniteur ouvert pendant que tu appliques garde ses anciens réglages : ferme-le, puis applique à nouveau.
- Certains jeux et certaines applications dessinent leur propre pointeur : le tien n'y apparaît pas.
- Après « Tout annuler », un diaporama ou « Windows à la une » se réactive à la main dans les Paramètres.

## Participation

Au premier lancement, Hodag demande s'il peut te compter parmi ses utilisateurs. Sans ton accord, rien n'est envoyé. Avec, il envoie une fois par semaine au plus à [ping.zrx.one](https://ping.zrx.one/) son nom, sa version et un numéro tiré au hasard. Rien sur toi, ton bureau ou ton PC. Le choix se change à tout moment dans « À propos » ; ton installation est alors retirée des chiffres.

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

Pour changer la version d'un outil : mettre à jour `TOOLS` dans `tools.js` (adresse, taille, empreinte) et, pour YASB, remplacer `test/yasb-schema.json`. Pour Yazi, prendre la révision de `mime-ext.yazi` écrite pour la même version : la plus récente vise souvent un Yazi pas encore publié.

Chaque modification visible ajoute son entrée au journal : `node scripts/changelog.mjs "Résumé simple"`. Active le contrôle automatique après un clone avec `git config core.hooksPath .githooks`. La marche à suivre pour publier une version est dans [CLAUDE.md](CLAUDE.md).

## Licence et remerciements

Code sous licence [MIT](LICENSE). Les polices gardent la leur, voir `assets/fonts`. `assets/yazi/mime-ext.yazi` vient de [yazi-rs/plugins](https://github.com/yazi-rs/plugins) (licence MIT). `test/yasb-schema.json` vient de [YASB](https://github.com/amnweb/yasb). Hodag ne fait que réunir et configurer le travail des projets cités plus haut : merci à leurs auteurs.
