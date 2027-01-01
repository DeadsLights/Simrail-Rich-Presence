# Politique de sécurité

> [!NOTE]
> Ceci est la version traduite en française, néanmoins, elle est sujette à être moins mis à jour comparé à la [version non traduite](https://github.com/DeadsLights/Simrail-Rich-Presence/blob/main/SECURITY.md)

**Projet :** SimRail Rich-Presence (application de bureau Windows 11 et site web associé)
**Versions concernées :** `0.0.1` et suivantes
**Dernière mise à jour :** 31/12/2026
**Responsable :** [DeadsLights](https://discord.com/users/843009938661048331)

## Versions prises en charge

Seule la dernière version publiée bénéficie de correctifs de sécurité. Les versions plus anciennes sont mises à jour automatiquement : au lancement, l’application vérifie https://simrail-rp.wispbyte.org/version.json et bloque les versions obsolètes en invitant l’utilisateur à télécharger la dernière version depuis `https://simrail-rp.vercel.app/`.

| Version | Prise en charge |
| ------- | --------- |
| 0.0.2   | <- Version globale, en cours de développement |
| 0.0.1   | ✅ Actuelle |
| < 0.0.1 | ❌ N'existe pas :D |

## Signaler une vulnérabilité

Veuillez **ne pas** créer d'issues GitHub ni publier de détails d'exploitation dans une discussion publique ou privée concernant des problèmes de **sécurité**.

Signalez-les plutôt en privé :

1. Contactez **DeadsLights** sur Discord : https://discord.com/users/843009938661048331 (envoyez un message privé en précisant qu'il s'agit d'un problème de sécurité.)
2. Indiquez :
   - La version concernée (à partir du fichier `package.json` de l'application / numéro de version) et la version de Windows ;
   - Une description claire du problème et de son impact potentiel ;
   - Les étapes pour reproduire le problème, une preuve de concept ou des journaux (logs) si disponibles ;
   - Indiquez si vous pensez que le problème est déjà connu ou a été rendu public.
3. Vous recevrez un accusé de réception dans les **`72` heures** et une mise à jour sur le calendrier de correction une fois le problème identifié.
*See it, say it, sorted.*

Veuillez prévoir un délai raisonnable pour la correction du problème avant toute divulgation publique. Nous mentionnerons le ou les auteurs du signalement dans les notes de mise à jour s’ils le souhaitent.

## Modèle de menace et données traitées par l’application

SimRail Rich-Presence est une application compagnon locale qui affiche votre rôle (régulateur ou conducteur) SimRail sur Discord. Elle est conçue pour ne nécessiter **aucun identifiant ni aucun privilège élevé** :

- **Identité Steam :** lit uniquement l’ID du compte Steam local actif à partir du registre Windows (`HKCU\Software\Valve\Steam\ActiveProcess\ActiveUser`) et le convertit en un SteamID64 public (mis en cache pendant 5 minutes). En mode CLI, il peut également accepter un SteamID64 explicite ou l’URL d’un profil Steam.
- **Données SimRail :** effectue des requêtes GET en lecture seule vers les points de terminaison publics sur `https://panel.simrail.eu:8084/` (`servers-open`, `stations-open`, `trains-open`) afin de faire correspondre ce SteamID64 aux postes de régulateur et aux trains ouverts.
- **Discord :** utilise `@xhayper/discord-rpc` avec l’ID d’application Discord propre au projet pour activer/désactiver la fonctionnalité « Rich Presence ». Il ne lit pas les messages, les listes d’amis, les jetons ni aucune donnée relative au compte Discord.
- **Stockage local :** uniquement le fichier `settings.json` situé dans le dossier « user-data » du système d’exploitation (préférences de langue et d’effets sonores).
- **Réseau :** vérification de la version au démarrage (`https://simrail-rp.wispbyte.org/version.json`) et le bouton « Rich Presence » renvoyant vers `https://simrail-rp.wispbyte.org/`. Aucune télémétrie, analyse ou suivi.

## Limites connues et bonnes pratiques

- Téléchargez les versions uniquement depuis le [site officiel](https://simrail-rp.vercel.app/) ou ce dépôt. **N'exécutez jamais un fichier `.exe` provenant d'une autre source.**
- La version portable n'est **pas signée** (aucun certificat de signature de code n'est configuré) ; Windows SmartScreen affichera donc très probablement un avertissement lors du premier lancement. Vérifiez la source et contactez le responsable du projet avant de contourner cet avertissement.
- L’application s’appuie sur des points de terminaison HTTPS de confiance (`panel.simrail.eu:8084`, `steamcommunity.com`, `simrail-rp.wispbyte.org`). Si vous soupçonnez un détournement DNS ou un point de terminaison compromis, signalez-le immédiatement.
- Les rapports de vulnérabilité concernant des services tiers (SimRail, Steam, Discord) doivent être envoyés directement à ces fournisseurs.

## Divulgation et correctifs

Les vulnérabilités confirmées seront corrigées dans une nouvelle version, publiée avec un journal des modifications et un fichier `version.json` mis à jour afin que tous les utilisateurs soient invités à effectuer la mise à jour. Les problèmes critiques feront l’objet d’une coordination avec la personne ayant signalé la vulnérabilité avant toute divulgation publique.

> [!IMPORTANT]
> **Avis concernant le projet indépendant**
>
> ***SimRail Rich-Presence est un projet communautaire indépendant qui n’est ni affilié à, ni approuvé par, ni sponsorisé par SimRail S.A., Koleje Mazowieckie, PKP ou Discord. Tous les noms et marques déposées de tiers appartiennent à leurs propriétaires respectifs.***
