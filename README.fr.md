# Blindspot · v1.21.0

[English](README.md) · [한국어](README.ko.md) · [简体中文](README.zh-Hans.md) · [हिन्दी](README.hi.md) · [Español](README.es.md) · [Français](README.fr.md)

Blindspot ajoute automatiquement des rappels dans DeepSeek Harness pour tous les modèles et fournisseurs. Ils couvrent les résultats incomplets, les transactions de base de données et les réponses tardives.

`text` invite à vérifier les limites du surlignage des résultats et les suffixes des noms de longueur limitée. Testez les émojis composés et les consonnes conjointes comme `क्ष` (Unicode GB9c) avec et sans `Intl.Segmenter`. Utilisez un polyfill pour les graphèmes si nécessaire. Le contrôle des points de code ne vérifie pas ces limites.

Depuis la version 1.12, les limites de deux rappels et de 256 caractères concernent uniquement le message du modèle. Le contrôle `text` reste actif si le rappel manque de place. Désactiver la règle désactive aussi le contrôle.

Pour `text`, les réponses JavaScript et les écritures complètes JS autorisées sont analysées automatiquement sans exécution. Consultez `/blindspot status` ou `polyfill` dans `/blindspot results`. `missing-fallback` indique un repli apparemment absent, `unverified` une incertitude et `null` aucun diagnostic. Limite de 65 536 unités UTF-16 par entrée. Testez sans API.

Pour un alias direct comme `const C = Intl.Segmenter; new C()` dans la même portée, l’avertissement indique l’appel du constructeur. Les gardes, les solutions de repli et les références ambiguës restent non vérifiées.

Depuis 1.13, `polyfillReport.state` distingue `not-run` de `no-target`. `details` conserve 32 motifs au plus avec origine, bloc, ligne et colonne à partir de 1, sans texte source. `omitted` compte les autres. Erreurs d’analyse, TS/JSX non pris en charge, dépassement de taille et éventuels polyfills externes restent non vérifiés.

Le diagnostic étendu vérifie le JS final après une modification unitaire autorisée et réussie si les empreintes concordent. Pour trois fichiers autorisés, `persist` simule refus, exceptions et nouvelles tentatives sans exécuter le code du projet ni choisir de correctif. Désactivez `extendedChecks` pour garder les contrôles initiaux.

Activez **Réponses tardives** dans les contrôles étendus avec la règle `stale` (option désactivée par défaut). Pour les réponses pertinentes et les modifications JS approuvées, une seule fonction synchrone est analysée sur huit combinaisons de `open`, `worker` et `round`. En cas de mise à jour tardive, le panneau et `/blindspot results` affichent un exemple synthétique. Les chemins inconnus restent non vérifiés.

Les mesures du compte officiel et de Command Code sont séparées. Sans version de l’hôte, build, effort de raisonnement ou consommation, la politique reste fixe. La sélection hors ligne ne mesure ni la qualité du code ni les économies de jetons.

Ouvrez le panneau de session pour consulter les indices et la suite sans commande. Si l’hôte ne reconnaît pas la session active, utilisez `/blindspot results`.

Le panneau reste vide en l’absence de résultats et de comparaison de coût. En cas d’échec ou après cinq secondes, sélectionnez **Réessayer** pour recharger le diagnostic de la session sans solliciter à nouveau le modèle.

`persist` vérifie qu’un échec de stockage local ne laisse ni faux succès ni solde erroné.

`batch` propose de grouper les lectures SQL ou IndexedDB et de vérifier les résultats sans lancer de requête.

`parity` conseille de partager les contrôles entre aperçu et exécution ou devis et paiement, puis de les répéter avant écriture.

L’aperçu et `--explain` indiquent les mêmes identifiants de règles, motifs d’exclusion et longueurs des consignes (points de code Unicode et octets UTF-8).

## Installation

**npm · 1.11.2**  ·  **1.21.0 (.tgz)**  ·  **Rappels automatiques et paramètres**

Vérifiez la version publiée avec `npm view dsh-blindspot@latest version`. La commande ci-dessous installe la version 1.11.2 sans les nouveaux diagnostics. Utilisez l’archive locale en attendant la publication de la version 1.21.0 sur npm.

Depuis la version 1.11.2, Blindspot vérifie les API de DSH au démarrage. Les versions plus récentes de DSH peuvent le charger si ces API restent compatibles.

Remplacez `desktop` par le nom de votre profil et installez [Blindspot depuis npm](https://www.npmjs.com/package/dsh-blindspot).

~~~powershell
$targetProfile = 'desktop'
dsh plugin --profile $targetProfile add dsh-blindspot@1.11.2
~~~

Pour une installation hors ligne, conservez l’archive dans un dossier permanent et ouvrez PowerShell dans ce dossier. Pour créer l’archive à partir des sources, exécutez `npm run release` dans le dépôt puis ouvrez `dist`.

```powershell
$targetProfile = 'desktop'
$archive = (Resolve-Path -LiteralPath './dsh-blindspot-1.21.0.tgz').Path
dsh plugin --profile $targetProfile add $archive --offline --ignore-scripts
```

Redémarrez DSH. Les rappels sont actifs par défaut pour tous les modèles. Dans **Paramètres → Blindspot**, réglez les rappels automatiques, la langue et chaque règle. Les changements prennent effet à la demande suivante.

## Exemple

```text
/blindspot lang fr
/blindspot preview Enregistre les commandes et les paiements dans deux tables PostgreSQL
```

Utilisez `/blindspot off` pour suspendre les rappels et `/blindspot auto` pour rétablir les paramètres du profil. La vérification des fichiers et les propositions de correctifs nécessitent une autorisation distincte, révoquée lors du changement de modèle ou de fournisseur. Optimisation automatique du coût uniquement · DeepSeek Flash 1214.

`/blindspot on` ne donne plus accès. Choisissez un mode et vérifiez le chemin. Si le fichier est fiable et que la limite compte des points de code Unicode, lancez la commande `/blindspot approve <code>` affichée sous 60 secondes.

```text
/blindspot on verify label.js
/blindspot on repair label.js
```

`verify` contrôle les opérations DSH `write` et `edit` à correspondance unique. `repair` vérifie aussi une proposition en mémoire. Aucun mode ne modifie les fichiers ni n’exécute le code du projet. `/blindspot results` affiche les 32 derniers contrôles, `/blindspot patch` la proposition et `/blindspot off` efface autorisation et historique.

Par défaut, une seule vérification est active. Utilisez `/blindspot parallel 2` ou `4` dans chaque session autorisée pour vérifier des fichiers distincts en parallèle. La limite active la plus basse prévaut. En cas de conflit, le verdict est suspendu sans retarder les écritures DSH. `/blindspot parallel 1` rétablit le mode séquentiel.

Autorisez `/blindspot on repair label.js --compare` pour tester deux variantes au maximum sur le même original. `/blindspot patch` propose la variante validée qui ajoute et supprime le moins d’octets au total. En cas d’égalité, consultez `/blindspot patch 1` et `/blindspot patch 2`. Sans cette option, une seule variante est testée.

Blindspot exécute deux fois les mêmes tests avant et après la modification. Seul le passage du succès à l’échec indique une régression. Aucun correctif en cas d’échec antérieur, ambigu ou instable. Un fichier dont la création est confirmée (`created`) peut recevoir une suggestion.

Revenir au contrôle unique → `/blindspot attribution off` · ↩ `/blindspot attribution on`

Dans une même session autorisée, seuls les succès sur un contenu identique sont réutilisés. La première correspondance puis une sur 32 sont vérifiées intégralement. Utilisez `/blindspot reuse off` pour tout vérifier et `/blindspot reuse on` pour réactiver la réutilisation.

Par défaut, `/blindspot trim observe` mesure les économies possibles en octets sans changer les rappels. Avec `/blindspot trim on`, après validation d’une tâche mentionnant `truncateLabel`, seul le rappel sur la découpe Unicode est omis pendant 60 s au maximum. Les rappels sur le surlignage et les suffixes restent visibles. `/blindspot trim off` rétablit le texte. Les résultats indiquent des octets UTF-8, pas des jetons facturés.

Un chemin relatif `.js` ou `.mjs` de 16 Kio maximum, par défaut `label.js`. Seul un module contenant la fonction ci-dessous ou sa version corrigée est reconnu. La limite est un entier positif ou nul. Les autres formes et les modifications externes ou par terminal ne sont pas garanties.

```js
export function truncateLabel(value, limit) { return value.slice(0, limit); }
```

## Règles de session

Ajoutez `hint` devant `exclude`, `include` et `reset`. Désactiver une règle coupe ses rappels et diagnostics. La vérification et l’aperçu des correctifs autorisés restent disponibles.

Utilisez `/blindspot hint exclude atomic` pour écarter une règle en double et `/blindspot hint include atomic` pour la rétablir. Consultez les identifiants avec `/blindspot status`. Lancez `/blindspot hint reset` ou désactivez le module pour effacer les exclusions.

## Langue

Choisissez la langue de la session avec `/blindspot lang fr`. Le mode `auto` consulte les préférences de DSH puis les variables d’environnement. L’anglais est la langue de repli. La CLI des règles accepte `--lang`.

`en` · `ko` · `zh-Hans` · `hi` · `es` · `fr` · `auto`

```powershell
node tools/rules.mjs --lang fr --task "Enregistre les commandes et les paiements dans deux tables PostgreSQL"
```

## Mise à jour, retour en arrière et suppression

Conservez l’ancien paquet. Installez la nouvelle version dans le même profil, redémarrez et vérifiez la version. Pour revenir en arrière, exécutez les deux premières commandes et redémarrez. La dernière commande supprime le module.

```powershell
$previous = (Resolve-Path -LiteralPath './dsh-blindspot-1.20.0.tgz').Path
dsh plugin --profile $targetProfile add $previous --offline --ignore-scripts
```

```powershell
dsh plugin --profile $targetProfile remove dsh-blindspot
```

## Limites

Chaque requête reçoit au plus deux consignes et 256 caractères au total. La détection par mots-clés peut mal interpréter le contexte. Le module ne conserve pas les demandes originales et ne lance aucun appel supplémentaire au modèle. Les consignes sont comptées dans l’entrée. Évitez de les répéter dans `AGENTS.md`. L’effet sur la qualité du code reste à mesurer.

## `--bundle`

Autorisez trois fichiers du même dossier dans l’ordre interface, stockage et état. Seuls les modèles synchrones exacts de cet exemple à corriger sont pris en charge. Le contrôle couvre annulation, nouvelle tentative et effets en double. Le correctif groupé reste une proposition.

~~~text
/blindspot on repair --bundle ui.mjs store.mjs state.mjs --compare
~~~

`ui.mjs`

~~~js
import {save} from './store.mjs';
import {apply} from './state.mjs';
export function submit(db,state,id,notify){apply(state,id);notify(id);return save(db,id)}
~~~

`store.mjs`

~~~js
export function save(db,id){if(db.has(id))return false;db.lock(id);db.receipt(id);return true}
~~~

`state.mjs`

~~~js
export function apply(state,id){state.push(id)}
~~~

## `--journal`

Le journal est facultatif. Après redémarrage, autorisez les mêmes fichiers et options. La reprise vérifie les fichiers sans répéter les écritures. Les changements partiels ou externes restent en attente. Désactiver le journal conserve les entrées. Resolve efface uniquement la fiche choisie. Les données supprimées ne sont pas récupérables.

~~~text
/blindspot on repair label.js --journal
/blindspot approve <code>
/blindspot journal list
/blindspot journal resume <id>
/blindspot journal resolve <id>
/blindspot journal off
~~~

## `/blindspot guard`

Une régression grave reproduite après application suspend uniquement la version concernée dans ce projet. Vérifications et rappels restent actifs. Consultez `/blindspot guard` puis `/blindspot guard recheck <transform>` pour demander une nouvelle autorisation après vérification. Avec `--journal`, les suspensions persistent au redémarrage. En cas d’erreur de surveillance, seule la vérification reste active.

## `/blindspot cost`

Le panneau et `status` affichent les jetons par réussite vérifiée pour fixed / trial, les paires valides, les demandes de suivi de la tâche en cours ou précédente et le motif de la décision. Les octets omis et les essais A/B/C sont exclus de la sélection automatique.

Après autorisation, lancez `/blindspot cost start` avant la tâche et `/blindspot cost finish` après la dernière réponse, relances comprises. Consultez `/blindspot cost`. Comparez `cost fixed` et `cost trial` sur des entrées identiques en clôturant chaque tâche séparément. La sélection exige trois paires, au moins 15% de jetons en moins par réussite vérifiée, un taux de réussite préservé et aucune régression grave. Sans données, la politique reste fixe. Aucun appel supplémentaire au modèle.
