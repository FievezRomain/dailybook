# Gabarits téléphone et tablette Vasco

Les dimensions sont en unités logiques React Native, dp sur Android et points sur iOS. `ResponsiveLayoutProvider` soustrait les zones sûres à la fenêtre et partage la même mesure avec les composants de mise en page. Il la recalcule au redimensionnement et au changement de taille du texte. Un écran partagé étroit utilise le gabarit compact, y compris sur tablette.

| Classe | Largeur utile | Formats de recette | Organisation |
| --- | ---: | --- | --- |
| Compact | Moins de 600 | 320 × 640, 360 × 800, 390 × 844, 430 × 932 et 512 × 900 en fenêtre partagée | Navigation basse et déroulement vertical. 390 × 844 est la référence Figma. |
| Moyen | De 600 à 839 | 600 × 960, 768 × 1024 et 844 × 390 en paysage avec zone sûre latérale | Marges de 24 et navigation plus large. Une ou deux colonnes selon l’espace réellement disponible. |
| Étendu | De 840 à 1199 | 840 × 1100, 1024 × 768 et 1194 × 834 | Deux colonnes là où elles donnent accès à des sections complémentaires. Les détails et les formulaires gardent une largeur de lecture. |
| Large | De 1200 à 1599 | 1280 × 800 et 1366 × 1024 | Contenu large centré et plafonné à 1040. |
| Très large | 1600 et plus | 1600 × 1000 | Même limite de lecture avec davantage d’espace latéral. |

Les deux colonnes nécessitent au moins 736 de largeur utile et 480 de hauteur utile, avec un agrandissement du texte de 140 % maximum. En dessous de 540 de hauteur, les écrans courts peuvent défiler et le sélecteur d’heure utilise la saisie. Les formulaires d’authentification plafonnent à 390 en compact et 520 à partir du format moyen. Les formulaires et feuilles d’action sont centrés sur tablette, avec une largeur maximale de 640 et des actions accessibles au clavier.

`RootScreen wide` et `DetailScreen wide` autorisent les gabarits larges selon l’espace disponible. Les écrans composent `AdaptiveColumns`, `AdaptiveGrid`, `AdaptiveMasonry` et `AdaptiveContent`. Ces composants choisissent à la volée la largeur et les colonnes à partir de la même politique de fenêtre. La variante `metrics` garde deux valeurs côte à côte sur téléphone et les empile pour le texte agrandi.

Les couleurs, composants et états Light, Dark, Glass et fallback Solid utilisent les mêmes tokens pour tous les gabarits. Les surfaces Solid et Glass partagent la même géométrie. La navigation conserve ses cinq destinations et les actions restent disponibles dans le même ordre de lecture. Prévoir des zones tactiles d’au moins 44 points sur iOS et viser 48 dp sur Android.

| Parcours | Adaptation attendue |
| --- | --- |
| Connexion, inscription, vérification, récupération | Formulaire centré, scroll en fenêtre courte, champs et validation accessibles avec clavier ouvert. |
| Accueil, agenda et événements | Aujourd’hui et Prochains jours côte à côte quand la place le permet. L’agenda présente calendrier et résultats sur deux colonnes. Les événements conservent leurs détails et formulaires. |
| Animaux et médias | Navigation et infos centrées. Sur grand format, le suivi physique associe mesures et photos. La photo active reste sélectionnée lors du redimensionnement. |
| Suivi, objectifs et statistiques | Grille des objectifs, graphique et historique côte à côte selon le gabarit. En lecture agrandie, les sections se replient verticalement. |
| Notes, contacts, groupes, souhaits | Cartes réparties sur la largeur disponible. Les filtres, invitations, états vides et accès Premium restent accessibles. |
| Plus, notifications, compte et paramètres | Les listes, détails et commandes restent centrés et défilables. La navigation flottante tient compte des zones sûres et réserve la place nécessaire pour le dernier élément. |
| Création, modification et sélecteurs | Une seule feuille active par parcours. Tester le clavier, le retour, le glissement, la confirmation d’abandon, la rotation et la visibilité permanente du bouton de validation. |

Pour la recette native, ouvrir chaque parcours en portrait, en paysage et en écran partagé. Répéter en Light, Dark, Solid et Glass lorsque disponible, puis avec la taille de texte à 200 %. Vérifier les états chargement, contenu, vide, erreur et Premium, la mise au point avec VoiceOver ou TalkBack et la conservation des données en cours de saisie lors du redimensionnement.

Les paliers de largeur reprennent les [classes de fenêtres Android](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes). Pour iOS et iPadOS, suivre les [recommandations Apple sur les tailles de fenêtre et zones sûres](https://developer.apple.com/design/human-interface-guidelines/layout).
