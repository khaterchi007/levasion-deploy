# Procédure de déploiement — L'Évasion

Comptez environ 2 h la première fois. Les étapes sont dans l'ordre.

**Ce qu'il vous faut :**

- un compte GitHub (dépôts publics, c'est suffisant) ;
- le nom de domaine `levasion-bar.com` (accès à sa zone DNS) ;
- un petit serveur Linux (VPS 1 vCPU / 1–2 Go RAM, ~5 €/mois : OVH, Hetzner, Scaleway…) ;
- un compte Google Cloud (gratuit) pour le SSO ;
- un compte expo.dev (gratuit) pour construire l'app tablette ;
- une tablette Android (ou un iPad + compte Apple Developer à 99 €/an).

---

## 1. Publier les dépôts sur GitHub

Créez 4 dépôts **vides** sur GitHub (sans README) : `levasion-api`, `levasion-web`, `levasion-tablet`, `levasion-deploy`.
Puis, pour chacun (remplacez `MON_COMPTE`) :

```bash
cd levasion-api            # puis levasion-web, levasion-tablet, levasion-deploy
git add -A
git commit -m "Initialisation"
git remote add origin git@github.com:MON_COMPTE/levasion-api.git
git push -u origin main
```

> 🔒 Les dépôts étant **publics**, ne commitez jamais de `.env` ni de clés (les `.gitignore` sont déjà en place).
> Les ID clients OAuth Google ne sont pas des secrets ; `JWT_SECRET` et `TABLE_SIGNING_SECRET` le sont.

Dès le push, GitHub Actions construit les images :

- `ghcr.io/MON_COMPTE/levasion-api:latest`
- `ghcr.io/MON_COMPTE/levasion-web:latest`

(onglet **Actions** de chaque dépôt — tests compris pour l'API).

### Rendre les images publiques

Une nouvelle image GHCR est **privée par défaut**, même si le dépôt est public.
Pour chaque image : profil GitHub → **Packages** → `levasion-api` → **Package settings** →
*Change visibility* → **Public**. Idem pour `levasion-web`.

> Alternative si vous préférez garder les images privées : sur le serveur,
> `echo <PAT> | docker login ghcr.io -u MON_COMPTE --password-stdin` avec un *Personal Access Token*
> (classic) ayant uniquement le scope `read:packages`.

---

## 2. Google Cloud : SSO des serveurs

1. <https://console.cloud.google.com> → créer un projet « levasion ».
2. **APIs & Services → OAuth consent screen** (« Google Auth Platform ») :
   type **External**, nom « L'Évasion Staff », email de support.
   Dans *Audience*, laissez en mode **Testing** et ajoutez comme *test users* les comptes Gmail des serveurs
   (jusqu'à 100 comptes, aucune validation Google nécessaire).
3. **Credentials → Create credentials → OAuth client ID**, créer :
   - un client **Web application** (nom « levasion-api ») → notez son *Client ID* : c'est le
     `GOOGLE_WEB_CLIENT_ID` de l'app et il va dans `GOOGLE_CLIENT_IDS` de l'API ;
   - un client **Android** : package `com.levasionbar.staff`, empreinte **SHA-1** = celle donnée par
     `eas credentials` (étape 6) ;
   - *(iPad seulement)* un client **iOS** : bundle ID `com.levasionbar.staff` → ajoutez aussi son ID à
     `GOOGLE_CLIENT_IDS` et créez la variable EAS `EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID` (étape 6).

Qui peut se connecter est décidé par l'API (table `users`) :

- **`ADMIN_EMAILS`** (fichier `.env`) : le ou les **administrateurs principaux** — toujours admin, impossibles à
  supprimer depuis l'app (vous ne pouvez pas vous enfermer dehors) ;
- tous les autres comptes se gèrent sur la tablette, onglet **Back-office → Équipe** : ajouter un email avec le rôle
  **serveur** (commandes + disponibilités) ou **administrateur** (en plus : back-office), promouvoir, retirer.
  Effet immédiat, sans redémarrage.

> N'oubliez pas d'ajouter aussi ces comptes comme *test users* de l'écran de consentement Google tant que
> l'application OAuth est en mode *Testing*.

---

## 3. Le serveur (VPS)

Sur un Ubuntu/Debian récent :

```bash
# Docker
curl -fsSL https://get.docker.com | sh
sudo adduser --disabled-password deploy && sudo usermod -aG docker deploy

# Pare-feu : SSH + web uniquement
sudo ufw allow OpenSSH && sudo ufw allow 80 && sudo ufw allow 443 && sudo ufw enable
```

### DNS

Chez votre registrar, zone `levasion-bar.com` :

| Type | Nom | Valeur |
|---|---|---|
| A | `@` | IP du VPS |
| A | `www` | IP du VPS |
| AAAA | `@` / `www` | IPv6 du VPS (si disponible) |

Vérifiez : `dig +short levasion-bar.com` doit renvoyer l'IP du serveur **avant** de lancer Caddy
(sinon le certificat HTTPS ne peut pas être obtenu).

### Configuration

```bash
sudo -iu deploy
git clone https://github.com/MON_COMPTE/levasion-deploy.git levasion
cd levasion
cp .env.example .env
sed -i "s|^JWT_SECRET=.*|JWT_SECRET=$(openssl rand -base64 48 | tr -d '\n')|" .env
nano .env       # GHCR_OWNER (en minuscules), ACME_EMAIL, MAX_TABLES, GOOGLE_CLIENT_IDS, ADMIN_EMAILS
chmod 600 .env
```

> ⚠️ **Sauvegardez `.env`** (gestionnaire de mots de passe). `JWT_SECRET` est le seul secret indispensable ;
> `TABLE_SIGNING_SECRET` ne sert qu'à reprendre des QR codes imprimés avant la version 2 (voir § 5).

### Démarrage

```bash
docker compose pull
docker compose up -d
docker compose logs -f caddy     # attendre "certificate obtained successfully"
curl https://levasion-bar.com/api/health     # {"ok":true}
```

Ouvrez <https://levasion-bar.com> : le menu s'affiche (en lecture seule, sans QR code).

---

## 4. Le menu

Au premier démarrage, l'API charge le menu d'exemple (`levasion-api/data/menu.seed.json`).
**Avant le premier démarrage en production**, adaptez ce fichier (noms, descriptions, prix en centimes),
poussez : l'image est reconstruite. Si la base existe déjà, repartez d'une base vide :

```bash
docker compose down && docker volume rm levasion_api_data && docker compose up -d
```

Ensuite, tout se fait depuis la tablette :

- onglet **Disponibilités** (tous les serveurs) : marquer un article **épuisé / disponible** ;
- onglet **Back-office → Carte** (administrateurs uniquement) : créer, renommer, supprimer des catégories ;
  créer, modifier (nom, description, prix) et supprimer des articles. Les clients voient le changement au
  prochain chargement du menu ; les commandes déjà passées gardent leur prix.

---

## 5. Les tables et leurs QR codes

**Tout se fait depuis la tablette**, avec un compte administrateur : onglet **Back-office → Tables**.
Aucune commande à taper sur le serveur.

| Besoin | Dans la tablette |
|---|---|
| Imprimer les QR codes | **Imprimer tous les QR codes** (ou **Imprimer** sur une table) : une page s'ouvre dans le navigateur, bouton **Imprimer / PDF**. **Envoyer le lien** (mail, WhatsApp…) pour imprimer depuis un ordinateur ; le lien expire au bout d'une heure. |
| Ajouter / retirer des tables | **Modifier le nombre** : les nouvelles tables reçoivent leur QR code (proposé à l'impression), les tables existantes gardent le leur. Les tables sont numérotées de 1 à N. |
| Un QR code perdu, abîmé, ou utilisé à distance | **Nouveau QR code** sur la table : l'ancien ne fonctionne plus, les autres tables ne changent pas. |
| Tout réinitialiser (QR photographiés et abusés…) | **Tout remplacer** : plus aucun QR imprimé ne fonctionne, il faut tous les réimprimer. |

Imprimez en **taille réelle (100 %)**, pas « ajuster à la page ». Testez **avant de découper** : scannez un QR →
le badge « Table N » s'affiche en haut et le bouton « + » est présent sur les articles.

Chaque QR ouvre `https://levasion-bar.com/t/<table>?k=<clé>`. La clé, aléatoire et propre à chaque table, empêche
de commander pour une autre table en changeant le numéro dans l'adresse. Les clés sont **dans la base de données**
(volume `api_data`) : elle fait partie de la sauvegarde (§ 8).

> Reprise d'une installation existante : au premier démarrage de cette version, l'API crée les tables
> 1..`MAX_TABLES` avec les clés calculées depuis `TABLE_SIGNING_SECRET`. **Les QR codes déjà imprimés restent
> donc valables** ; laissez `TABLE_SIGNING_SECRET` dans `.env` (il ne sert plus qu'à cela).

---

## 6. L'application tablette

Sur votre poste (Node.js 24 installé) :

```bash
cd levasion-tablet
npm install
npx eas-cli login
npx eas-cli init                                   # lie le projet à expo.dev
# ID du client OAuth "Web" (étape 2) → variable EAS, lue par les builds (PC ou GitHub Actions)
npx eas-cli env:create --name EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID --value "<id>.apps.googleusercontent.com" \
  --environment development --environment preview --environment production --visibility plaintext
npm run env:pull                                   # copie locale dans .env.local (non commitée)
npx eas-cli build -p android --profile preview     # 1er build : accepter la génération du keystore
npx eas-cli credentials -p android                 # copier "SHA1 Fingerprint"
```

→ Reportez ce SHA-1 dans le client OAuth **Android** de Google Cloud (étape 2).
Commitez/poussez `app.config.ts` s'il a été modifié par `eas init`.
Détails des variables : [README de levasion-tablet](https://github.com/khaterchi007/levasion-tablet#configuration).

**Installation** : sur la tablette, ouvrez le lien de l'APK fourni à la fin du build (page du build sur
expo.dev, ou QR code affiché), autorisez l'installation depuis des sources inconnues.

**Builds suivants via GitHub** : créez un *Access token* sur expo.dev et ajoutez-le dans le dépôt
`levasion-tablet` : *Settings → Secrets and variables → Actions* → `EXPO_TOKEN`.
Puis *Actions → « Build tablette (EAS) » → Run workflow*.

**Réglages conseillés sur la tablette** : volume des notifications au maximum, désactiver l'optimisation de
batterie pour l'app, la laisser au premier plan pendant le service (l'écran reste allumé automatiquement),
tablette branchée sur secteur.

---

## 7. Déploiements suivants

Une modification du site ou de l'API :

1. `git push` sur `main` → GitHub Actions publie une nouvelle image `latest` (+ `sha-xxxxxxx`).
2. Mise à jour du serveur, au choix :
   - **à la main** : `cd ~/levasion && docker compose pull && docker compose up -d`
   - **depuis GitHub** : dépôt `levasion-deploy` → *Actions → « Déployer sur le serveur » → Run workflow*.
     Secrets à créer une fois dans ce dépôt :

     | Secret | Valeur |
     |---|---|
     | `SSH_HOST` | IP du VPS |
     | `SSH_USER` | `deploy` |
     | `SSH_PRIVATE_KEY` | clé privée dédiée (`ssh-keygen -t ed25519 -f deploy_key`), la publique dans `~deploy/.ssh/authorized_keys` |
     | `SSH_KNOWN_HOSTS` | sortie de `ssh-keyscan -H IP_DU_VPS` |

**Revenir en arrière** : relancer le workflow (ou `API_TAG=sha-abc1234 docker compose up -d`) avec le tag de
la version précédente (visible dans *Packages* sur GitHub).

**Versions** : `git tag v1.1.0 && git push --tags` publie aussi l'image `1.1.0`.

---

## 8. Sauvegarde

Toutes les données (menu, équipe, commandes du jour) sont dans le volume `levasion_api_data`
(fichier SQLite). Les commandes ne sont pas conservées : l'API supprime les commandes **payées
à 00:30** et **toutes les commandes à 06:00** (heure de Paris, réglable via `PURGE_PAID_AT`,
`PURGE_ALL_AT`, `PURGE_TIMEZONE` dans `.env`, ou `PURGE_ENABLED=0` pour désactiver).
La sauvegarde de 4:30 ci-dessous contient donc encore les commandes non payées de la nuit. Sauvegarde quotidienne, par exemple via `crontab -e` de l'utilisateur `deploy` :

```cron
30 4 * * * docker run --rm -v levasion_api_data:/data -v $HOME/backups:/b alpine sh -c 'cp /data/levasion.db /b/levasion-$(date +\%F).db && find /b -name "*.db" -mtime +30 -delete'
```

Pensez à copier aussi `~/levasion/.env` et `~/backups` hors du serveur.

---

## Dépannage

| Symptôme | Cause probable |
|---|---|
| Caddy n'obtient pas de certificat | DNS pas encore propagé, ou ports 80/443 fermés |
| `docker compose pull` → *denied* | images encore privées (§1) ou `GHCR_OWNER` pas en minuscules |
| Le client voit « QR code n'est pas valide » | QR code remplacé depuis la tablette (réimprimer celui de la table : Back-office → Tables → Imprimer), ou table retirée (numéro supérieur au nombre de tables) |
| Tablette : `DEVELOPER_ERROR` à la connexion | SHA-1 du keystore EAS absent du client OAuth Android, ou mauvais package |
| Tablette : « xxx n'est pas autorisé » | email absent de l'équipe : l'ajouter dans Back-office → Équipe (ou dans `ADMIN_EMAILS`) |
| Tablette : « Jeton Google invalide » | `GOOGLE_CLIENT_IDS` ne contient pas l'ID du client **Web** de la variable EAS `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` |
| Point rouge « Reconnexion… » sur la tablette | Wi-Fi du bar coupé ou serveur arrêté ; les commandes sont rechargées à la reconnexion |
| Logs | `docker compose logs -f api` |

## Évolutions possibles

- Notifications push (FCM/APNs) quand l'app tablette est en arrière-plan.
- Photos des articles dans le back-office.
- Paiement en ligne (Stripe) depuis le site client.
- Appel serveur / demande d'addition depuis le téléphone.
