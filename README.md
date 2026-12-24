# Le Casse du sirop d'érable

Next.js 16 et Postgres. Aucun compte joueur : chacun entre avec le QR code de sa carte.

## Démarrer

1. Dans Supabase, mets un ancien projet en pause, crée le nouveau et garde le mot de passe de la base.
   Copie ensuite la chaîne Connect > Transaction pooler (port 6543).
2. `cp .env.example .env.local`, puis remplis `DATABASE_URL` et `ADMIN_KEY` (16 caractères minimum).
3. `npm install`
4. `npm run db:init` crée les tables et les 18 joueurs.
5. `npm run dev`, puis ouvre http://localhost:3000/admin.

N'importe quel Postgres convient : seule `DATABASE_URL` change. L'app n'utilise ni l'API ni les clés Supabase, et les tables sont fermées à cette API (RLS sans policy).

## Mettre en ligne

1. Pousse le projet sur un dépôt **privé** et importe-le dans Vercel.
2. Ajoute `DATABASE_URL`, `ADMIN_KEY` et `SITE_URL` (l'adresse publique), puis redéploie.
3. Ouvre `/admin/cartes` sur le site en ligne et imprime en A4, à 100 %.

## Avant de partir

Un projet Supabase gratuit est mis en pause après une semaine de faible activité. Ouvre l'app tous les jours ou deux, et vérifie `/admin` le 31 au soir et le 1er avant l'apéro.

## Pendant le week-end

- À l'apéro : « Lancer la partie » tire les rôles et les missions, et publie l'indice 1.
- Après chaque épreuve, en deux temps : valide l'équipe gagnante, puis « Envoyer les indices » quand tu veux. Entre les deux, les joueurs voient la victoire mais pas les indices.
- Pour corriger : « Annuler » retire d'abord la victoire en attente, sinon la dernière étape envoyée. La victoire reste alors enregistrée et modifiable. Les téléphones suivent en quelques secondes.
- « Redonner les 10 secondes » : rend l'aperçu du tableau pour un indice déjà regardé, à un joueur ou à tous.
- Au goûter : l'inspecteur choisit l'indice à vérifier.
- Au procès : chacun vote sur son téléphone. La page de l'arbitre compte les votes reçus.
- Après le procès : « Révéler le verdict ».

« Recommencer à zéro » efface la partie de test et garde les QR codes. N'ouvre pas la table `jeu` pendant la partie : elle contient le nom du voleur.

## Le tableau de la Cène

- Chaque indice visuel donne un seul aperçu de 10 secondes par joueur, sauf si l'arbitre le redonne. La durée est `DUREE_APERCU` dans `lib/regles.ts`.
- L'aperçu se regarde en paysage : le joueur est invité à tourner son téléphone, et les 10 secondes ne démarrent qu'ensuite.
- Les images sont dans `prive/`, jamais dans `public/` : sinon leur adresse suffirait pour les revoir.
- Le tableau est affiché en permanence à partir du procès.

## Portraits

`public/portraits/N.webp` contient des portraits neutres, sans déguisement. N'y mets jamais un visage découpé dans la Cène.

## Où modifier

- `lib/regles.ts` : étapes, textes des indices, points. `npm test` vérifie que l'enquête reste soluble.
- `data/missions.json` : 18 missions générales et 18 qui visent quelqu'un (`cible` = numéro du suspect). Garde ces deux nombres. Ne les relis pas si tu joues.
- `alibi` dans `data/suspects.json` : il s'affiche dans l'app. N'y mentionne aucun trait à retrouver sur la Cène.
- `data/suspects.json` : ne change aucun attribut sans relancer `npm test`. Relance ensuite `npm run db:init`.
