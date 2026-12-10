# MAKEUP — Espace collaborateurs

Application web React/Vite connectée à Supabase. Interface responsive en français, avec inscription, authentification, espace collaborateur, espace administrateur et suivi manuel des commandes.

## Fonctions incluses
- Inscription avec nom d'utilisateur, coordonnées, réseaux sociaux, tarifs, adresse et mot de passe.
- Connexion sécurisée par e-mail + mot de passe (l'identifiant public choisi à l'inscription est conservé sur le profil).
- Confirmation d'adresse e-mail et demande de réinitialisation du mot de passe via Supabase Auth.
- Validation/refus des candidatures par un administrateur.
- Personnalisation des intitulés des champs du formulaire d’inscription depuis l’administration ; les nouveaux intitulés sont partagés avec tous les visiteurs.
- Création de commandes et mise à jour des statuts / numéros / liens de suivi.
- Consultation des commandes par le collaborateur après validation du compte.
- Fiche administrateur détaillée pour consulter les données de chaque collaborateur : identifiant, coordonnées, adresse, réseaux, audience, tarifs, style de contenu, statut et date d’inscription.
- Envoi d’un lien de réinitialisation du mot de passe depuis la fiche administrateur.
- Politiques RLS côté base de données : un collaborateur ne voit que son profil et ses commandes; seul un administrateur gère les données globales.

## Démarrage
1. Créer un projet sur https://supabase.com/.
2. Dans Supabase > SQL Editor, exécuter `supabase/schema.sql` (y compris la table `portal_settings` qui permet de mémoriser les intitulés personnalisés).
3. Dans Authentication > URL Configuration, définir l'URL de votre site et les URL de redirection autorisées.
4. Copier `.env.example` vers `.env`, puis renseigner l'URL du projet et la clé publique `anon` (jamais la clé `service_role`).
5. Installer et lancer :
   ```bash
   npm install
   npm run dev
   ```
6. Créer le compte qui servira d'administrateur depuis l'écran d'inscription. Après confirmation de l'e-mail, exécuter dans Supabase SQL Editor la commande commentée à la fin de `supabase/schema.sql`, en remplaçant l'adresse par celle du compte administrateur.
7. Déployer l'application sur un hébergeur compatible Vite (par ex. Vercel ou Netlify) et configurer les mêmes variables d'environnement.

## Sécurité des mots de passe
Les mots de passe ne sont jamais affichés ni récupérables par l’administrateur. Supabase Auth les protège (hachage côté service d’authentification). L’administrateur peut déclencher l’envoi d’un lien de réinitialisation à l’adresse e-mail du collaborateur. Il ne faut jamais stocker de mot de passe en clair dans la base de profils.

## Note sur l'identifiant de connexion
Supabase Auth utilise l'adresse e-mail et le mot de passe pour l'authentification. Le nom d'utilisateur choisi à l'inscription sert d'identifiant public dans la plateforme, mais la connexion se fait avec l'adresse e-mail. Pour permettre une vraie connexion par pseudo, il faudra ajouter un service serveur dédié (sans exposer les adresses e-mail dans le navigateur).

## À compléter avant mise en production
- Ajouter les mentions légales et une politique de confidentialité propres à l'entité qui exploite ce portail (ne pas recopier automatiquement celles de la boutique).
- Définir la durée de conservation des candidatures et les modalités d'exercice des droits RGPD.
- Configurer le SMTP personnalisé Supabase pour les e-mails de confirmation/réinitialisation.
- Vérifier les règles de validation des formulaires, la sécurité, les sauvegardes et les tests sur un projet Supabase réel.
- L'accès administrateur doit être attribué uniquement depuis le SQL Editor par une personne autorisée.

Le dépôt ne contient aucune clé ni aucun compte réel. La connexion à Supabase et l'hébergement sont nécessaires pour rendre le portail accessible publiquement.

## Personnalisation des champs d’inscription
Depuis l’espace administrateur, le panneau « Personnaliser le formulaire d’inscription » permet de modifier les intitulés (par exemple « Instagram » en « Compte Instagram principal »). Les changements sont enregistrés dans Supabase et visibles sur la page publique d’inscription pour tous les visiteurs. Les noms techniques des champs et la structure des données restent fixes pour préserver le fonctionnement de la plateforme.
