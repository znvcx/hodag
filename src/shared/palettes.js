import { fromHsl, isLight, mix, readable, toHsl } from './color.js';

export const HUES = ['red', 'yellow', 'green', 'cyan', 'blue', 'magenta'];
export const HUE_NAMES = {
  red: 'Rouge', yellow: 'Jaune', green: 'Vert', cyan: 'Cyan', blue: 'Bleu', magenta: 'Magenta',
};

const p = (name, accent, bg, surface, raised, fg, dim, red, green, yellow, blue, magenta, cyan) => ({
  name, accent, bg, surface, raised, fg, dim, red, green, yellow, blue, magenta, cyan,
});

/** Une palette Hodag : six teintes de même force, tirées vers celle du thème pour rester de la même famille. */
const soft = (name, accent, bg, fg, tint, sat, light) => {
  const hue = (h) => { const d = ((tint - h + 540) % 360) - 180; return readable(fromHsl((h + d * 0.14 + 360) % 360, sat, light), bg, 3.6); };
  return p(name, accent, bg, mix(bg, fg, 0.08), mix(bg, fg, 0.2), fg, readable(mix(bg, fg, 0.5), bg, 4.5), hue(355), hue(105), hue(40), hue(212), hue(300), hue(178));
};

export const PALETTES = {
  // Créées pour Hodag.
  hodag: p('Hodag', 'yellow', '#10252b', '#1a363c', '#2b5054', '#e3eedd', '#84a69f', '#e8705f', '#a9d46a', '#f0cf65', '#6fb3d9', '#d79ac0', '#6fd3bf'),
  lavande: soft('Lavande', 'magenta', '#211f2e', '#dcd7ea', 265, 0.5, 0.75),
  sauge: soft('Sauge', 'green', '#1f2623', '#d5ddd3', 130, 0.3, 0.68),
  peche: soft('Pêche', 'red', '#2a2023', '#efdcd3', 18, 0.6, 0.75),
  brume: soft('Brume', 'blue', '#252b33', '#d3dae2', 210, 0.34, 0.72),
  matcha: soft('Matcha', 'green', '#24281d', '#dfe0c8', 85, 0.36, 0.67),
  minuit: soft('Minuit', 'blue', '#141a2b', '#ccd5ea', 225, 0.55, 0.74),
  cerisier: soft('Cerisier', 'magenta', '#291f29', '#ecd8e0', 330, 0.52, 0.77),
  abysses: soft('Abysses', 'cyan', '#0f2229', '#cbe0e2', 188, 0.42, 0.68),
  argile: soft('Argile', 'red', '#2b231f', '#e6d6c8', 22, 0.42, 0.68),
  miel: soft('Miel', 'yellow', '#29231a', '#ebddc2', 42, 0.55, 0.69),
  bruyere: soft('Bruyère', 'magenta', '#262129', '#dfd5df', 295, 0.28, 0.71),
  lagon: soft('Lagon', 'cyan', '#1a2830', '#d6e6e6', 175, 0.5, 0.71),
  polaire: soft('Polaire', 'cyan', '#1f2933', '#dde8ee', 195, 0.42, 0.76),
  figue: soft('Figue', 'red', '#241b26', '#e5d5df', 335, 0.42, 0.7),
  moka: p('Catppuccin', 'magenta', '#1e1e2e', '#313244', '#45475a', '#cdd6f4', '#8c91ab', '#f38ba8', '#a6e3a1', '#f9e2af', '#89b4fa', '#cba6f7', '#94e2d5'),
  tokyo: p('Tokyo Night', 'blue', '#1a1b26', '#24283b', '#414868', '#c0caf5', '#7f89b0', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff'),
  neon: p('Synthwave', 'magenta', '#1b1033', '#2a1a4d', '#43307a', '#f3e9ff', '#9a88cc', '#ff4f7b', '#4dffc3', '#ffe45e', '#4fa8ff', '#ff5fd2', '#40e8ff'),
  gruvbox: p('Gruvbox', 'yellow', '#282828', '#3c3836', '#504945', '#ebdbb2', '#a39584', '#fb4934', '#b8bb26', '#fabd2f', '#83a598', '#d3869b', '#8ec07c'),
  nord: p('Nord', 'cyan', '#2e3440', '#3b4252', '#4c566a', '#e5e9f0', '#97a3b8', '#bf616a', '#a3be8c', '#ebcb8b', '#81a1c1', '#b48ead', '#88c0d0'),
  foret: p('Everforest', 'green', '#272e33', '#343f44', '#475258', '#d3c6aa', '#8f9c93', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092'),
  rose: p('Rosé Pine', 'red', '#191724', '#26233a', '#403d52', '#e0def4', '#908caa', '#eb6f92', '#95b1ac', '#f6c177', '#5fa3bd', '#c4a7e7', '#9ccfd8'),
  dracula: p('Dracula', 'magenta', '#282a36', '#3a3d4f', '#565a75', '#f8f8f2', '#929cc4', '#ff5555', '#50fa7b', '#f1fa8c', '#a48cf9', '#ff79c6', '#8be9fd'),
  phosphore: p('Phosphore', 'green', '#07120b', '#0e2114', '#1b3c25', '#8dff9a', '#4c9a59', '#ffb454', '#5dff7f', '#d7ff8a', '#4fd6a0', '#9affc4', '#7dffd8'),
  ambre: p('Ambre', 'yellow', '#150d04', '#26190a', '#43300f', '#ffc46b', '#a8763a', '#ff6a3d', '#d9c25a', '#ffb000', '#e8a04e', '#ff9b70', '#f2cf8f'),
  encre: p('Encre', 'red', '#000000', '#121416', '#262a2e', '#f2f4f5', '#80878d', '#ff3b4e', '#b9c2c6', '#e3e6e7', '#9fa9af', '#d0d5d8', '#c2cbd0'),
  sorbet: soft('Sorbet', 'red', '#f7ecea', '#51414a', 350, 0.48, 0.48),
  lilas: soft('Lilas', 'magenta', '#efebf6', '#443f58', 265, 0.42, 0.5),
  the: soft('Thé au lait', 'yellow', '#f2eadd', '#4f4437', 35, 0.45, 0.42),
  menthe: soft('Menthe', 'green', '#e6f0ea', '#33473f', 155, 0.4, 0.4),
  craie: p('Craie', 'blue', '#e9edf0', '#d7dde2', '#bcc6ce', '#1f2a36', '#5b6875', '#c2344d', '#2b7549', '#8a5e00', '#2459c4', '#8a3fb0', '#0a6f7c'),

  // Thèmes connus, tirés de iTerm2-Color-Schemes (licence MIT). Une teinte illisible sur son fond est légèrement poussée.
macchiato: p('Catppuccin Macchiato', 'magenta', '#24273a', '#313549', '#45495f', '#cad3f5', '#8d92a8', '#ed8796', '#a6da95', '#eed49f', '#8aadf4', '#f5bde6', '#8bd5ca'),
  frappe: p('Catppuccin Frappé', 'blue', '#303446', '#3c4054', '#4e5369', '#c6d0f5', '#9ba0b5', '#e78284', '#a6d189', '#e5c890', '#8caaee', '#f4b8e4', '#81c8be'),
  rosemoon: p('Rosé Pine Moon', 'magenta', '#232136', '#323045', '#49475c', '#e0def4', '#8b889e', '#eb6f92', '#3e8fb0', '#f6c177', '#9ccfd8', '#c4a7e7', '#ea9a97'),
  tokyostorm: p('Tokyo Night Storm', 'blue', '#24283b', '#30354a', '#434860', '#c0caf5', '#898ea8', '#f7768e', '#9ece6a', '#e0af68', '#7aa2f7', '#bb9af7', '#7dcfff'),
  tokyomoon: p('Tokyo Night Moon', 'magenta', '#222436', '#2f3245', '#43475c', '#c8d3f5', '#868ca3', '#ff757f', '#c3e88d', '#ffc777', '#82aaff', '#c099ff', '#86e1fc'),
  kanagawa: p('Kanagawa', 'yellow', '#1f1f28', '#2e2e34', '#454445', '#dcd7ba', '#898881', '#c34043', '#76946a', '#c0a36e', '#7e9cd8', '#957fb8', '#6a9589'),
  kanadragon: p('Kanagawa Dragon', 'green', '#181616', '#262424', '#3b3a39', '#c5c9c5', '#a6a69c', '#c4746e', '#8a9a7b', '#c4b28a', '#8ba4b0', '#a292a3', '#8ea4a2'),
  gruvmat: p('Gruvbox Material', 'green', '#282828', '#363431', '#4a463e', '#d4be98', '#9b9289', '#ea6962', '#a9b665', '#d8a657', '#7daea3', '#d3869b', '#89b482'),
  everdoux: p('Everforest doux', 'cyan', '#293136', '#373d3f', '#4b4f4d', '#d3c6aa', '#a6b0a0', '#e67e80', '#a7c080', '#dbbc7f', '#7fbbb3', '#d699b6', '#83c092'),
  ayumirage: p('Ayu Mirage', 'yellow', '#1f2430', '#2d313c', '#42454d', '#cccac2', '#8c8d8e', '#ed8274', '#87d96c', '#facc6e', '#6dcbfa', '#dabafa', '#90e1c6'),
  ayu: p('Ayu', 'yellow', '#0b0e14', '#191c21', '#2f3134', '#bfbdb6', '#7a7a7a', '#ea6c73', '#7fd962', '#f9af4f', '#53bdfa', '#cda1fa', '#90e1c6'),
  onedark: p('One Dark', 'blue', '#21252b', '#2c3037', '#3d4149', '#abb2bf', '#8c8c8c', '#e06c75', '#98c379', '#e5c07b', '#61afef', '#c678dd', '#56b6c2'),
  onenord: p('One Nord', 'cyan', '#2e3440', '#3d424e', '#535863', '#e5e9f0', '#989ca4', '#e06c75', '#9ec183', '#ebcb8b', '#81a1c1', '#b988b0', '#88c0d0'),
  nightowl: p('Night Owl', 'blue', '#011627', '#122637', '#2c3e4e', '#d6deeb', '#788592', '#ef5350', '#22da6e', '#addb67', '#82aaff', '#c792ea', '#21c7a8'),
  nightfox: p('Nightfox', 'blue', '#192330', '#27313d', '#3d4550', '#cdcecf', '#898e94', '#c94f6d', '#81b29a', '#dbc074', '#719cd6', '#9d79d6', '#63cdcf'),
  duskfox: p('Duskfox', 'magenta', '#232136', '#323045', '#49475c', '#e0def4', '#8c8a9d', '#eb6f92', '#a3be8c', '#f6c177', '#569fba', '#c4a7e7', '#9ccfd8'),
  terafox: p('Terafox', 'cyan', '#152528', '#263538', '#3f4c4f', '#e6eaea', '#838d8e', '#e85c51', '#7aa4a1', '#fda47f', '#5a93aa', '#ad5c7c', '#a1cdd8'),
  carbonfox: p('Carbonfox', 'magenta', '#161616', '#282828', '#424243', '#f2f4f8', '#848587', '#ee5396', '#25be6a', '#08bdba', '#78a9ff', '#be95ff', '#33b1ff'),
  matocean: p('Material Ocean', 'blue', '#0f111a', '#191b25', '#292b35', '#8f93a2', '#6f858f', '#ff5370', '#c3e88d', '#ffcb6b', '#82aaff', '#c792ea', '#89ddff'),
  material: p('Material', 'cyan', '#212121', '#313333', '#4a4d4d', '#eeffff', '#889090', '#ff5370', '#c3e88d', '#ffcb6b', '#82aaff', '#c792ea', '#89ddff'),
  monokai: p('Monokai Pro', 'yellow', '#2d2a2e', '#3e3b3e', '#565457', '#fcfcfa', '#959394', '#ff6188', '#a9dc76', '#ffd866', '#fc9867', '#ab9df2', '#78dce8'),
  ristretto: p('Monokai Ristretto', 'red', '#2c2525', '#3d3535', '#564e4e', '#fff1f3', '#968b8c', '#fd6883', '#adda78', '#f9cc6c', '#f38d70', '#a8a9eb', '#85dacc'),
  octagon: p('Monokai Octagon', 'green', '#282a3a', '#383a49', '#4f525f', '#eaf2f1', '#8e939a', '#ff657a', '#bad761', '#ffd76d', '#ff9b5e', '#c39ac9', '#9cd1bb'),
  machine: p('Monokai Machine', 'cyan', '#273136', '#374146', '#505a5e', '#f2fffc', '#929c9d', '#ff6d7e', '#a2e57b', '#ffed72', '#ffb270', '#baa0f8', '#7cd5f1'),
  solarized: p('Solarized sombre', 'cyan', '#001e27', '#0b2830', '#1b363e', '#879698', '#78888d', '#d11c24', '#738a05', '#a57706', '#2176c7', '#c61c6f', '#259286'),
  selenized: p('Selenized', 'yellow', '#103c48', '#1d4651', '#2f565f', '#adbcbc', '#94a5aa', '#fa5750', '#75b938', '#dbb32d', '#4695f7', '#f275be', '#41c7b9'),
  horizon: p('Horizon', 'red', '#1c1e26', '#2b2d34', '#41434a', '#d5d8da', '#84868a', '#e95678', '#29d398', '#fab795', '#26bbd9', '#ee64ac', '#59e1e3'),
  iceberg: p('Iceberg', 'blue', '#161821', '#24262f', '#393b44', '#c6c8d1', '#7d8197', '#e27878', '#b4be82', '#e2a478', '#84a0c6', '#a093c7', '#89b8c2'),
  oceanic: p('Oceanic Next', 'cyan', '#162c35', '#243841', '#384b54', '#c0c5ce', '#89949b', '#ec5f67', '#99c794', '#fac863', '#6699cc', '#c594c5', '#5fb3b3'),
  poimandres: p('Poimandres', 'cyan', '#1a1e28', '#252935', '#363a49', '#a6accd', '#868a9b', '#d0679d', '#5de4c7', '#fffac2', '#89ddff', '#fcc5e9', '#add7ff'),
  vesper: p('Vesper', 'yellow', '#101010', '#232323', '#404040', '#ffffff', '#7e7e7e', '#f5a191', '#90b99f', '#e6b99d', '#aca1cf', '#e29eca', '#ea83a5'),
  vague: p('Vague', 'blue', '#141415', '#232324', '#39393a', '#cdcdcd', '#808094', '#d8647e', '#7fa563', '#f3be7c', '#6e94b2', '#bb9dbd', '#aeaed1'),
  oxocarbon: p('Oxocarbon', 'magenta', '#161616', '#282828', '#424243', '#f2f4f8', '#848587', '#00dfdb', '#00b4ff', '#ff4297', '#00c15a', '#c693ff', '#ff74b8'),
  flexoki: p('Flexoki', 'yellow', '#100f0f', '#1f1e1d', '#363533', '#cecdc3', '#807f7b', '#d14d41', '#879a39', '#d0a215', '#4385be', '#ce5d97', '#3aa99f'),
  github: p('GitHub tamisé', 'blue', '#212830', '#2f363e', '#444b53', '#d1d7e0', '#898f96', '#f47067', '#57ab5a', '#c69026', '#539bf5', '#b083f0', '#39c5cf'),
  melange: p('Melange', 'yellow', '#292522', '#393430', '#504b46', '#ece1d7', '#998a7b', '#bd8183', '#78997a', '#e49b5d', '#7f91b2', '#b380b0', '#7b9695'),
  jellybeans: p('Jellybeans', 'blue', '#121212', '#222222', '#3b3b3b', '#dedede', '#bdbdbd', '#e27373', '#94b979', '#ffba7b', '#97bedc', '#e1c0fa', '#00988e'),
  zenburn: p('Zenburn', 'yellow', '#3f3f3f', '#4c4c4a', '#5e5e5b', '#dcdccc', '#98afa4', '#9c8484', '#60b48a', '#f0dfaf', '#84909c', '#dc8cc3', '#8cd0d3'),
  seoul: p('Seoulbones', 'cyan', '#4b4b4b', '#575757', '#686868', '#dddddd', '#bbbbbb', '#e388a3', '#98bd99', '#ffdf9b', '#97bdde', '#a5a6c5', '#6fbdbe'),
  spacegray: p('Spacegray', 'cyan', '#222222', '#2e2e2d', '#41403e', '#bdbaae', '#8d8b86', '#ec5f67', '#81a764', '#fec254', '#5486c0', '#bf83c1', '#57c2c1'),
  andromeda: p('Andromeda', 'cyan', '#262a33', '#353941', '#4c4f57', '#e5e5e5', '#909295', '#d14141', '#05bc79', '#e5e512', '#2d78ca', '#bc3fbc', '#0fa8cd'),
  aura: p('Aura', 'magenta', '#15141b', '#26252c', '#403f45', '#edecee', '#818085', '#ff6767', '#61ffca', '#ffca85', '#a277ff', '#a277ff', '#61ffca'),
  fairyfloss: p('Fairyfloss', 'magenta', '#5a5475', '#67617f', '#7a758e', '#f8f8f2', '#cfcdd5', '#fc85b0', '#c2ffdf', '#e6c000', '#c2ffdf', '#ffb8d1', '#c5a3ff'),
  sakura: p('Sakura', 'red', '#18131e', '#281b2d', '#3f2844', '#dd7bdc', '#887f7b', '#d52370', '#41af1a', '#bc7053', '#6964ab', '#c71fbf', '#939393'),
  challenger: p('Challenger Deep', 'magenta', '#1e1c31', '#2c2c40', '#414355', '#cbe1e7', '#808995', '#ff5458', '#62d196', '#ffb378', '#65b2ff', '#906cff', '#63f2f1'),
  kanso: p('Kansō Zen', 'blue', '#090e13', '#181d21', '#2f3337', '#c5c9c7', '#a4a7a4', '#c4746e', '#8a9a7b', '#c4b28a', '#8ba4b0', '#a292a3', '#8ea4a2'),
  mellow: p('Mellow', 'magenta', '#161617', '#242426', '#3a393b', '#c9c7cd', '#818083', '#f5a191', '#90b99f', '#e6b99d', '#aca1cf', '#e29eca', '#ea83a5'),
  miasma: p('Miasma', 'green', '#222222', '#2f2f2d', '#42423e', '#c2c2b0', '#898981', '#7a6b59', '#5f875f', '#b36d43', '#78824b', '#bb7744', '#c9a554'),
  lovelace: p('Lovelace', 'magenta', '#1d1f28', '#2f3139', '#4a4b53', '#fdfdfd', '#8d8e93', '#f37f97', '#5adecd', '#f2a272', '#8897f4', '#c574dd', '#79e6f3'),
  doomone: p('Doom One', 'magenta', '#282c34', '#343840', '#454a53', '#bbc2cf', '#9498a0', '#ff6c6b', '#98be65', '#ecbe7b', '#a9a1e1', '#c678dd', '#51afef'),
  earthsong: p('Earthsong', 'yellow', '#292520', '#38322b', '#4f453b', '#e5c7a9', '#9a8c7e', '#c94234', '#85c54c', '#f5ae2e', '#1398b9', '#d0633d', '#509552'),
  embers: p('Embers', 'red', '#16130f', '#211e19', '#322e29', '#a39a90', '#847f7a', '#826d57', '#57826d', '#6d8257', '#735e87', '#82576d', '#576d82'),
  sonokai: p('Sonokai', 'green', '#2c2e34', '#3b3c42', '#505257', '#e2e2e3', '#9398a2', '#fc5d7c', '#9ed072', '#e7c664', '#76cce0', '#b39df3', '#f39660'),
  shades: p('Shades of Purple', 'yellow', '#1e1d40', '#302f4f', '#4b4a66', '#ffffff', '#8f8ea0', '#d90429', '#3ad900', '#ffe700', '#6f4bff', '#ff2c70', '#00c5c7'),
  moonfly: p('Moonfly', 'blue', '#080808', '#161616', '#2c2c2c', '#bdbdbd', '#949494', '#ff5454', '#8cc85f', '#e3c78a', '#80a0ff', '#cf87e8', '#79dac8'),
  srcery: p('Srcery', 'yellow', '#1c1b19', '#2e2b27', '#49443b', '#fce8c3', '#918175', '#ef2f27', '#519f50', '#fbb829', '#2c78bf', '#e02c6d', '#0aaeb3'),
  tomorrow: p('Tomorrow Night', 'blue', '#1d1f21', '#2a2d2e', '#3f4142', '#c5c8c6', '#888a8a', '#cc6666', '#b5bd68', '#f0c674', '#81a2be', '#b294bb', '#8abeb7'),
  eighties: p('Tomorrow Eighties', 'yellow', '#2d2d2d', '#3a3a3a', '#4d4d4d', '#cccccc', '#979797', '#f2777a', '#99cc99', '#ffcc66', '#6699cc', '#cc99cc', '#66cccc'),
  everblush: p('Everblush', 'cyan', '#141b1e', '#242a2d', '#3c4144', '#dadada', '#828686', '#e57474', '#8ccf7e', '#e5c76b', '#67b0e8', '#c47fd5', '#6cbfbf'),
  cobalt: p('Cobalt2', 'yellow', '#132738', '#263848', '#425260', '#ffffff', '#89939c', '#ff0000', '#38de21', '#ffe50a', '#276dd6', '#ff005d', '#00bbbb'),
  snazzy: p('Snazzy doux', 'magenta', '#282a36', '#383a44', '#50525a', '#eff0eb', '#919295', '#ff5c57', '#5af78e', '#f3f99d', '#57c7ff', '#ff6ac1', '#9aedfe'),
  noctis: p('Noctis', 'cyan', '#052529', '#133236', '#28464a', '#b2cacd', '#768e90', '#e66533', '#49e9a6', '#e4b781', '#49ace9', '#df769b', '#49d6e9'),
  viola: p('Noctis Viola', 'magenta', '#30243d', '#3c3049', '#4f435c', '#ccbfd9', '#988ea2', '#e66533', '#49e9a6', '#e4b781', '#49ace9', '#df769b', '#49d6e9'),
  mariana: p('Mariana', 'yellow', '#343d46', '#414a53', '#555d67', '#d8dee9', '#a3a9b1', '#ec5f66', '#99c794', '#f9ae58', '#6699cc', '#c695c6', '#5fb4b4'),
  lavandula: p('Lavandula', 'magenta', '#050014', '#100b1e', '#1f1b2d', '#898592', '#7b7883', '#974551', '#337e6f', '#7f6f49', '#5d5889', '#6e568e', '#58777f'),
  purplepeter: p('Purplepeter', 'magenta', '#2a1a4a', '#3a2a58', '#51436d', '#ece7fa', '#9086a6', '#ff796d', '#99b481', '#efdfac', '#66d9ef', '#e78fcd', '#ba8cff'),
  burnout: p('Warm Burnout', 'red', '#1a1510', '#27221d', '#3b3731', '#bfbdb6', '#808080', '#f06b73', '#70bf56', '#fdb04c', '#4fbfff', '#d0a1ff', '#93e2c8'),
  matchazen: p('Matcha Zen', 'green', '#f5f7ea', '#e6e8db', '#cfd2c3', '#354029', '#6b7063', '#c2452a', '#4e8c2e', '#927000', '#2e7c78', '#7e5ba6', '#2a8585'),
  latte: p('Catppuccin Latte', 'magenta', '#eff1f5', '#e2e4ea', '#ced1d9', '#4c4f69', '#6b6d77', '#d20f39', '#3d9a29', '#bb7718', '#1e66f5', '#c563ab', '#179299'),
  rosedawn: p('Rosé Pine Dawn', 'magenta', '#faf4ed', '#ede7e4', '#d9d4d6', '#575279', '#6c6873', '#b4637a', '#286983', '#bb7e2a', '#56949f', '#907aa9', '#c67874'),
  tokyoday: p('Tokyo Night Day', 'blue', '#e1e2e7', '#d3d6e1', '#bdc5d9', '#2e51a0', '#57637d', '#f52a65', '#587539', '#8c6c3e', '#2e7de9', '#9854f1', '#007197'),
  gruvlight: p('Gruvbox clair', 'yellow', '#fbf1c7', '#efe3bb', '#ddcfaa', '#654735', '#786a56', '#c14a4a', '#6c782e', '#b47109', '#45707a', '#945e80', '#4c7a5d'),
  everlight: p('Everforest clair', 'green', '#efebd4', '#e2e0cb', '#cfcfbe', '#515d64', '#666964', '#c16a6c', '#758857', '#9a8252', '#618e88', '#a3748a', '#5e8a69'),
  solarlight: p('Solarized clair', 'cyan', '#fdf6e3', '#efead9', '#dbd8cb', '#516269', '#6b6e6a', '#dc322f', '#809300', '#ae8400', '#268bd2', '#d33682', '#289b92'),
  ayulight: p('Ayu clair', 'yellow', '#f8f9fa', '#ecedee', '#d9dbdc', '#5c6166', '#6d6f71', '#e16869', '#5ba038', '#b38034', '#2f93d8', '#9e75c7', '#3b9c7c'),
  onelight: p('One Light', 'blue', '#fafafa', '#eaebeb', '#d3d4d5', '#383a42', '#6e6f72', '#de3e35', '#3f953a', '#a08a5e', '#2f5af3', '#950095', '#0184bc'),
  dayfox: p('Dayfox', 'blue', '#f6f2ee', '#e7e2e2', '#d1cad0', '#3d2b5a', '#534c45', '#a5222f', '#396847', '#ac5402', '#2848a9', '#6e33ce', '#287980'),
  dawnfox: p('Dawnfox', 'red', '#faf4ed', '#ede7e4', '#d9d4d6', '#575279', '#6c6873', '#b4637a', '#618774', '#bb7e2a', '#286983', '#907aa9', '#56949f'),
  lotus: p('Kanagawa Lotus', 'magenta', '#f2ecbc', '#e5e0b5', '#d2ceaa', '#545464', '#68665c', '#c84053', '#6f894e', '#77713f', '#4d699b', '#b35b79', '#597b75'),
  flexolight: p('Flexoki clair', 'cyan', '#fffcf0', '#ece9de', '#cfcdc3', '#100f0f', '#72716c', '#af3029', '#66800b', '#ad8301', '#205ea6', '#a02f6f', '#24837b'),
  githublight: p('GitHub clair', 'blue', '#ffffff', '#ededee', '#d2d3d4', '#1f2328', '#393f46', '#cf222e', '#116329', '#4d2d00', '#0969da', '#8250df', '#1b7c83'),
  melangelight: p('Melange clair', 'red', '#f1f1f1', '#e4e3e2', '#d2cecc', '#54433a', '#6f6966', '#bf7685', '#6a956d', '#bc5c00', '#738cb5', '#b674b4', '#6e9191'),
  iceberglight: p('Iceberg clair', 'blue', '#e8e9ec', '#dadbdf', '#c4c5cc', '#33374c', '#666870', '#cc517a', '#668e3d', '#bd6e37', '#2d539e', '#7759b4', '#3f83a6'),
  nordlight: p('Nord clair', 'blue', '#e5e9f0', '#d8dce4', '#c4c9d2', '#414858', '#646870', '#bf616a', '#728761', '#967d4d', '#6c87a2', '#977791', '#5d8894'),
  lux: p('Noctis Lux', 'yellow', '#fef8ec', '#eaebe1', '#cbd8d0', '#005661', '#5b7878', '#e34e1c', '#00a560', '#c3791e', '#0094f0', '#f5548c', '#0097ab'),
  noctislilac: p('Noctis Lilac', 'magenta', '#f2f1f8', '#e0deed', '#c4c1dc', '#0c006b', '#6b6696', '#e34e1c', '#009e5c', '#c3791e', '#008ee6', '#eb5086', '#0097ab'),
  owllight: p('Night Owl clair', 'magenta', '#ffffff', '#f0f0f1', '#d9d9dd', '#403f53', '#707777', '#d3423e', '#2aa298', '#b78f01', '#4876d6', '#403f53', '#08916a'),
};

const OWN = new Set(['hodag', 'lavande', 'sauge', 'peche', 'brume', 'matcha', 'minuit', 'cerisier', 'abysses', 'argile', 'miel', 'bruyere', 'lagon', 'polaire', 'figue', 'phosphore', 'ambre', 'encre', 'sorbet', 'lilas', 'the', 'menthe', 'craie']);
export const PALETTE_GROUPS = {
  all: { name: 'Tous', has: () => true }, dark: { name: 'Sombres', has: (id) => !isLight(PALETTES[id].bg) },
  light: { name: 'Clairs', has: (id) => isLight(PALETTES[id].bg) }, own: { name: 'Créés par Hodag', has: (id) => OWN.has(id) },
};

/** Les couleurs qu'on peut fixer une par une, en plus du fond, du texte et de l'accent. */
export const FREE = ['surface', 'raised', 'dim', ...HUES];
/** Oublie les couleurs fixées : elles sont à nouveau calculées. */
export const calculated = (keys = FREE) => Object.fromEntries(keys.map((k) => [k, null]));

/** Ce qu'il faut changer dans le rice pour qu'une seule couleur bouge, y compris sur un thème tout fait : il devient alors « La mienne ». */
export function recolor(config, palette, key, value) {
  const main = ['bg', 'fg', 'accent'].includes(key);
  const mine = config.palette === 'custom';
  const patch = { custom: main ? { [key]: value } : { colors: { [key]: value } } };
  // On part des couleurs affichées, sinon les autres bougeraient avec.
  if (!mine || (!main && !Object.keys(config.custom.colors).length)) {
    patch.palette = 'custom';
    patch.accent = HUES.find((k) => palette[k] === palette.main) || null;
    patch.custom = { bg: palette.bg, fg: palette.fg, accent: palette.main, ...patch.custom, colors: { ...Object.fromEntries(FREE.map((k) => [k, palette[k]])), ...patch.custom.colors } };
  }
  if (key === 'accent') patch.accent = null;
  // Les gris sont des mélanges du fond et du texte : ils les suivent.
  if (key === 'bg' || key === 'fg') patch.custom.colors = { ...patch.custom.colors, ...calculated(['surface', 'raised', 'dim']) };
  return patch;
}

/** Fabrique une palette complète et lisible à partir de trois couleurs. `colors` : celles que l'utilisateur a fixées lui-même. */
export function derivePalette({ bg, fg, accent, colors = {} }) {
  const fixed = Object.entries(colors);
  const light = isLight(bg);
  const text = readable(fg || (light ? '#1c222a' : '#e8ebf0'), bg, fixed.length ? 4.5 : 7); // un thème doux qu'on retouche garde sa douceur
  const [ah, as] = toHsl(accent);
  const sat = Math.max(0.38, Math.min(0.85, as));
  const hue = (h) => {
    // Chaque teinte est tirée un peu vers l'accent pour garder un air de famille.
    const d = ((ah - h + 540) % 360) - 180;
    return readable(fromHsl((h + d * 0.12 + 360) % 360, sat, light ? 0.38 : 0.68), bg, 3.6);
  };
  const out = {
    name: 'Sur mesure', accent: 'custom', bg,
    surface: mix(bg, text, 0.09), raised: mix(bg, text, 0.22), fg: text,
    dim: readable(mix(bg, text, 0.55), bg, 4.5),
    red: hue(352), yellow: hue(42), green: hue(115), cyan: hue(180), blue: hue(215), magenta: hue(300),
  };
  out.custom = readable(accent, bg, 3);
  // Une couleur choisie est respectée, tant qu'elle se distingue du fond.
  for (const [k, v] of fixed) out[k] = ['surface', 'raised'].includes(k) ? v : readable(v, bg, k === 'dim' ? 3 : 2);
  return out;
}

const TONES = [[15, 'rouge'], [42, 'orange'], [70, 'jaune'], [160, 'vert'], [195, 'cyan'], [255, 'bleu'], [290, 'violet'], [345, 'rose'], [361, 'rouge']];
const toneName = (hex) => { const [h, s] = toHsl(hex); return s < 0.12 ? 'gris' : TONES.find(([end]) => h < end)[1]; };
const HOME = { red: 355, yellow: 45, green: 115, cyan: 180, blue: 218, magenta: 300 };
const apart = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

/** Les couleurs qui comptent dans une image (pixels RGBA à plat), et si elle est plutôt claire. */
function colorsOf(data) {
  const bins = new Map();
  let lum = 0;
  let n = 0;
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue; // le transparent n'a pas de couleur
    const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
    const key = ((r >> 4) << 8) | ((g >> 4) << 4) | (b >> 4);
    const bin = bins.get(key) || [0, 0, 0, 0];
    bin[0] += r; bin[1] += g; bin[2] += b; bin[3]++;
    bins.set(key, bin);
    lum += (r + g + b) / 765;
    n++;
  }
  if (!n) return { colors: [{ hex: '#808080', weight: 1, hsl: [0, 0, 0.5], score: 0 }], light: false };
  const all = [...bins.values()].map(([r, g, b, c]) => {
    const hex = '#' + [r, g, b].map((v) => Math.round(v / c).toString(16).padStart(2, '0')).join('');
    const hsl = toHsl(hex);
    const weight = c / n;
    return { hex, weight, hsl, score: hsl[1] * (1 - Math.abs(hsl[2] - 0.6) * 1.4) * (0.35 + weight ** 0.35) };
  });
  const filtered = all.filter((c) => c.weight > 0.0008);
  return { colors: filtered.length ? filtered : all, light: lum / n > 0.68 };
}

/**
 * Des thèmes tirés d'une image, le plus fidèle d'abord : [{ name, bg, fg, accent, colors }], prêts pour « La mienne ».
 * Une teinte présente dans l'image est reprise ; celles qui manquent sont calculées pour s'accorder.
 */
export function palettesFromPixels(data) {
  const { colors, light } = colorsOf(data);
  const heavy = [...colors].sort((a, b) => b.weight - a.weight);
  const vivid = [...colors].sort((a, b) => b.score - a.score);
  const ground = (bright) => {
    const [h, s] = (heavy.find((c) => (bright ? c.hsl[2] > 0.7 : c.hsl[2] < 0.35)) || heavy[0]).hsl;
    return fromHsl(h, Math.min(s, 0.45), bright ? 0.93 : 0.11);
  };
  const accents = [];
  for (const c of vivid) if (accents.length < 3 && (!accents.length || (c.hsl[1] > 0.25 && c.score > vivid[0].score * 0.25 && accents.every((a) => apart(a.hsl[0], c.hsl[0]) > 40)))) accents.push(c);
  const make = (bright, seed) => {
    const bg = ground(bright);
    const found = {};
    for (const k of HUES) {
      const c = vivid.find((x) => x.hsl[1] > 0.25 && x.score > 0 && apart(x.hsl[0], HOME[k]) < 26);
      // Même teinte, mais assez claire ou assez sombre pour servir de texte.
      if (c) found[k] = readable(fromHsl(c.hsl[0], Math.min(c.hsl[1], 0.85), bright ? Math.min(c.hsl[2], 0.45) : Math.max(c.hsl[2], 0.58)), bg, 3.6);
    }
    const accent = readable(seed.hex, bg, 3);
    return { name: `${bright ? 'Clair' : 'Sombre'}, ${toneName(seed.hex)}`, bg, fg: derivePalette({ bg, accent }).fg, accent, colors: found };
  };
  return [make(light, accents[0]), make(!light, accents[0]), ...accents.slice(1).map((a) => make(light, a))];
}
