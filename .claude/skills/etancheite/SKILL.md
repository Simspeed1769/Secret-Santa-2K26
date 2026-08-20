---
name: etancheite
description: Rejoue la procédure complète d'étanchéité du contenu — verrous de date, solutions expurgées, score borné, en-têtes de cache, fouille du bundle de production. Invoquée à la main avant un déploiement ou une démonstration client.
disable-model-invocation: true
---

# Étanchéité

La règle numéro un du projet : **le contenu d'un jour futur ne doit jamais atteindre le
navigateur**, et **une solution ne quitte jamais le serveur**. Cette skill ne discute
pas de la règle, elle la met à l'épreuve et rend un verdict.

Tout le contrôle est dans un script, volontairement : une procédure qu'on retape à la
main est une procédure qu'on finit par abréger.

## Exécution

```bash
npm run emu      # dans un terminal
npm run seed
npm run dev      # dans un autre
npm run build    # nécessaire pour la fouille du bundle
node .claude/skills/etancheite/scripts/verifier.mjs
```

Le script sort en code 0 si tout passe, 1 si un contrôle échoue, 2 s'il n'a pas pu
démarrer (émulateurs éteints, serveur absent).

## Ce qui est vérifié

- `/api/days` ne renvoie que des statuts — ni type, ni payload, ni titre.
- Un jour futur répond 403 avec `{"error":"locked"}` et rien d'autre.
- Sans jeton : 401. Sans date simulée : les jours de décembre restent fermés.
- Un contenu de quiz part sans `answerIndex` ni `explanation` ; un contenu de jeu part
  sans `config.answer`.
- Une case ne se répond qu'une fois : le second appel renvoie le premier verdict sans
  toucher au score.
- Un choix hors bornes est rejeté ; une correction sur un jour futur est refusée.
- Un score de 999 envoyé par le client est ramené à 100.
- Les réponses `/api` portent `no-store`.
- La saisie des contenus (`/api/admin/days`) s'ouvre à un administrateur et répond **404**
  à tous les autres, en lecture comme en écriture.
- Le classement et la progression sont fermés sans jeton.
- Le bundle client de production ne contient ni comptes de test, ni panneau de dev, ni
  solutions, ni clé privée de compte de service.

## Lire le résultat

Le script rend un tableau, et **rien d'autre ne doit être ajouté au rapport**. Pas de
commentaire rassurant, pas de résumé fleuri : un contrôle passe ou il échoue.

En cas d'échec, la conduite à tenir est toujours la même : corriger, relancer le script
entier, et ne rapporter que le nouveau tableau. Un contrôle réparé isolément ne prouve
rien sur les autres.

## Deux faux positifs connus

**`answerIndex` dans le bundle.** L'identifiant apparaît légitimement dans le code du
composant de quiz, qui lit `verdict.answerIndex` sur la réponse du serveur *après* que
l'utilisateur a choisi. Le script cherche donc les solutions en tant que **valeurs**
(un fragment d'explication, un mot-réponse), jamais en tant que noms de propriété.

**La clé d'API web Firebase.** `NEXT_PUBLIC_FIREBASE_API_KEY` est publique par
conception : elle identifie le projet, elle n'autorise rien. Ce sont les règles
Firestore et la vérification du jeton côté serveur qui protègent les données. Seule une
**clé privée de compte de service** dans le bundle serait une fuite — c'est elle que le
script cherche.
