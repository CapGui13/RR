# Données du site Roy René

Les horaires, enseignants, tarifs, dates de compétitions, actualités et membres du bureau se modifient dans `_data/club.json`. Ce fichier est la source unique utilisée par Jekyll et par le JavaScript : ne pas recréer une seconde configuration dans `js/main.js`.

GitHub Pages génère le HTML à partir de `index.html`. Les horaires des cours et des Rondes de France, leur lien FFB, les tarifs et les données structurées sont ainsi présents avant l'exécution de JavaScript. Le rendu dynamique habituel reste en place pour les ateliers et actualités.

Le sitemap ne contient que l'URL canonique et n'indique pas de date de modification artificielle. Google Search Console : soumettre https://www.roy-rene-bridge.com/sitemap.xml puis inspecter l'URL d'accueil et demander une nouvelle indexation après le déploiement. Vérifier également l'ancienne URL /copie-de-le-club dans les rapports d'indexation avant d'ajouter une éventuelle redirection.
