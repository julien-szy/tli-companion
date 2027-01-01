# Rendre public un lien de build créé par un outil

Depuis décembre 2026, seul l'auteur d'un lien `/b/<id>` peut le rendre public (liste `/b`) : le compte connecté qui l'a
créé sur `/v` ou qui l'avait déjà publié puis remis en privé, la personne qui donne sa clé de retrait, ou un admin. Un lien créé par un outil
(`POST /api/public/v1/builds`, avec ou sans clé d'outil) n'a pas de compte auteur : depuis le site, personne ne peut le
rendre public sans sa clé, sauf un admin. L'API des outils ne change pas (`public: true` reste refusé avec
`reason: public-needs-login`).

## Ce qu'un outil peut faire

L'outil reçoit déjà `deleteKey` à la création du lien (une seule fois). Pour proposer la publication à son utilisateur,
il ouvre dans le navigateur de celui-ci :

    https://tlicompanion.com/b/<id>#key=<deleteKey>

Si le joueur a coché « publier » dans l'outil, ajouter `&publish=1` :

    https://tlicompanion.com/b/<id>#key=<deleteKey>&publish=1

La page ouvre alors directement la demande de publication en haut : connexion si besoin, puis confirmation du joueur.
Rien n'est publié sans ce clic. Même code + titre + auteur redonnent le même lien sans `deleteKey` : l'outil garde la clé
reçue la première fois. Sans clé (`deleteKey` absente ou perdue), ouvrir
`/b/<id>#publish=1` : si le lien n'est pas au joueur, la page lui crée le sien au moment où il confirme.

La visionneuse garde la clé dans le navigateur (le fragment `#…` n'est jamais envoyé au serveur), l'efface de
l'adresse, puis affiche « Rendre ce build public » ; l'utilisateur se connecte et publie, le build apparaît sous le nom
de son compte. La clé permet aussi de retirer le lien : l'outil ne la donne qu'à l'utilisateur qui a fait le build.

Texte pour les développeurs d'outils (anglais) :

> Only the author of a tlicompanion.com build link can make it public. Links created through the API have no author
> account, so to let your user publish one, open `https://tlicompanion.com/b/<id>#key=<deleteKey>` in their browser
> (the `deleteKey` you got when creating the link). The page keeps the key locally and shows "Make this build public"
> once they are logged in. Add `&publish=1` after the key to open the publish form right away: the player logs in if
> needed and confirms. Nothing is published without that click. The key also removes the link: only give it to the user who made the build.

## Builds déjà publics

Ils ne changent pas. Requête en lecture seule pour les lister avec le compte qui les a publiés (et le créateur quand il
est connu) :

```sql
SELECT v.id, v.title, datetime(v.public_at / 1000, 'unixepoch') AS publie_le,
       v.owner_id, u.name AS publie_par, v.creator_id, v.source AS outil,
       datetime(v.created_at / 1000, 'unixepoch') AS cree_le
FROM build_views v LEFT JOIN users u ON u.id = v.owner_id
WHERE v.public_at IS NOT NULL
ORDER BY v.public_at DESC;
```

Avant cette version, `creator_id` n'existait pas : il est vide pour tous les liens antérieurs (la colonne est ajoutée
au démarrage). Sur une base qui ne l'a pas encore, retirer `v.creator_id` de la requête.
