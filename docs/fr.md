# Red Sea ReefBeat

## Présentation

Cette intégration amène vos appareils d’aquarium **Red Sea ReefBeat** dans Gladys, sur votre réseau local : **ReefATO+** (osmolateur), **ReefDose 2 et 4** (pompes doseuses), **ReefLED** (rampes G1 et G2), **ReefMat** (filtre à rouleau), **ReefRun** (pompe de remontée et écumeur) et **ReefWave** (pompes de brassage).

Usages typiques : être prévenu quand la sonde de fuite de l’osmolateur est mouillée, quand le réservoir est vide ou qu’un supplément de la doseuse s’épuise ; doser un supplément depuis une scène ; passer tous les appareils en maintenance d’une seule scène pendant que vous travaillez dans le bac ; garder l’historique du réservoir, des doses et du rouleau dans Gladys.

Tout reste sur votre réseau : Gladys parle directement à chaque appareil, comme l’appli ReefBeat à la maison. Le cloud Red Sea n’est pas utilisé et aucun compte n’est nécessaire.

## Prérequis

- Gladys Assistant 5.3.0 ou plus récent.
- Des appareils ReefBeat installés dans l’appli ReefBeat et connectés au même réseau que Gladys. Donnez-leur des adresses IP fixes dans votre box.
- ReefControl et ReefPower ne sont pas encore pris en charge : « Tester la connexion » les signale.

## Configuration

1. Installez l’intégration et acceptez sa **découverte réseau** (une recherche SSDP, lancée par Gladys sur votre réseau).
2. **Adresses IP** (facultatif) : laissez vide si la recherche trouve vos appareils. Sinon saisissez leurs adresses IP, séparées par des virgules, par exemple `192.168.1.40, 192.168.1.41` (appareils sur un autre sous-réseau, réseau qui filtre la découverte).
3. **Autoriser les commandes** : désactivé par défaut. Un aquarium maintient des êtres vivants en vie : tant que vous ne l’activez pas, Gladys se contente de lire vos appareils. Ensuite, maintenance, marche/arrêt, remplissage et avance automatiques, doses manuelles et programme des LED se pilotent depuis les appareils, les scènes et les widgets.
4. **Intervalle de lecture** : la fréquence de lecture des appareils, 30 secondes par défaut (15 à 300).
5. Appuyez sur **Tester la connexion** : elle cherche les appareils, lit chacun d’eux et indique si les commandes sont autorisées.

## Utilisation

### Appareils

Ouvrez **Découverte** et lancez une recherche : un appareil Gladys par appareil ReefBeat, nommé d’après son modèle et la fin de son numéro de série (renommez-le à votre guise). Chacun a son **Mode** (automatique, maintenance, arrêté, nourrissage, urgence, réservoir vide, fin de rouleau…), un interrupteur **Maintenance** et un interrupteur **En marche** (éteint, il arrête l’appareil).

| Appareil | Fonctionnalités Gladys                                                                                                                                                                          |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| ReefATO+ | Reste du réservoir (ml), jours de réservoir restants, appoint du jour (ml), remplissages du jour et au total, niveau d’eau, sonde de fuite, température, remplissage automatique (interrupteur) |
| ReefDose | Par tête : reste de supplément dans le récipient (ml), jours restants, dose quotidienne (ml), dosé aujourd’hui (ml)                                                                             |
| ReefLED  | Canaux blanc et bleu (G1 : 50, 90, 160) ou intensité (G2 : 60, 115, 170), clair de lune (%), température de la rampe                                                                            |
| ReefMat  | Reste du rouleau (m), jours de rouleau restants, niveau du rouleau, avance automatique (interrupteur)                                                                                           |
| ReefRun  | Par pompe : vitesse (%), température, état                                                                                                                                                      |
| ReefWave | Mode, maintenance et marche seulement (son programme de vagues vit dans le cloud Red Sea)                                                                                                       |

### Widgets du tableau de bord

![Illustration générée des deux widgets : l’aquarium récifal avec ses tuiles et le mode de chaque appareil, et les têtes de la ReefDose avec le bouton de dose manuelle — pas une capture d’écran](https://raw.githubusercontent.com/William-De71/gladys-red-sea-reefbeat/main/docs/assets/widgets.fr.png)

- **Aquarium récifal** : des tuiles pour ce qui s’épuise (réservoir de l’osmolateur et ses jours restants, le supplément qui s’épuise en premier, le rouleau ReefMat et ses jours restants), puis une ligne par appareil avec son mode ; une fuite ou un appareil muet en rouge.
- **ReefDose** : les têtes d’une pompe doseuse (celle du réglage du widget, la première si vide) : supplément, ml par jour et aujourd’hui, ml restants, jours restants en pastille ; si les commandes sont autorisées, un bouton **Dose manuelle** qui demande la tête et le volume.

### Scènes

Déclencheurs :

- **Mode changé** : un appareil passe en maintenance, nourrissage ou urgence, le réservoir de l’osmolateur est vide, le rouleau ReefMat se termine, un appareil revient en automatique… (pas pour un changement fait par Gladys). Filtre par appareil et par nouveau mode.
- **Sonde de fuite** : la sonde de fuite d’un ReefATO+ devient mouillée, ou sèche à nouveau.
- **Supplément bientôt épuisé** : il reste à une tête aussi peu de jours que l’alerte de stock de la doseuse (2 jours par défaut) ; une fois, jusqu’au remplissage du récipient.
- **Appareil perdu ou revenu** : un appareil ne répond plus pendant 90 secondes au moins, ou répond à nouveau.

Actions (commandes autorisées) : **Dose manuelle** (doseuse, tête, 0,1 à 500 ml), **Avancer le rouleau ReefMat**, **Relancer le ReefATO+ après un réservoir vide**, **ReefLED : revenir à son programme**.

Une mesure est une valeur d’appareil : utilisez la condition habituelle « Valeur d’un appareil » pour la comparer (réservoir sous 2 000 ml, rouleau sous 3 m…).

Exemples :

- Quand la sonde de fuite de l’osmolateur est mouillée → envoyer un message sur votre téléphone et allumer l’entrée.
- Quand un supplément s’épuise → ajouter « {{triggerEvent.data.supplement}} » à votre liste de courses.
- Chaque dimanche à 10 h → activer l’interrupteur de maintenance de tous les appareils, et le couper une heure plus tard.

### Transport

Local uniquement : l’intégration interroge chaque appareil en HTTP simple sur votre réseau (`/device-info`, `/dashboard`, `/mode`…), comme l’appli ReefBeat sur le même réseau. Les appareils sont trouvés par une recherche SSDP que Gladys lance pour l’intégration. Aucune donnée ne sort de votre réseau.

## Dépannage

- **Aucun appareil trouvé** : vérifiez que Gladys et les appareils sont sur le même réseau ; saisissez leurs adresses IP dans la configuration ; après une réinstallation, acceptez la découverte réseau.
- **« ne répond pas »** : ouvrez `http://<adresse>/device-info` dans un navigateur sur le même réseau ; donnez à l’appareil une adresse IP fixe dans votre box. Un appareil dont l’adresse a changé est retrouvé par la recherche suivante.
- **« Commandes désactivées »** : activez « Autoriser les commandes » dans la configuration.
- **Une valeur ne bouge pas** : certaines valeurs ne sont envoyées que si leur fonction est active sur l’appareil (sonde de température de l’osmolateur, sonde de fuite).
- Pour signaler un problème : les versions de Gladys et de l’intégration, le résultat de « Tester la connexion » et les journaux de l’intégration (Intégrations → Red Sea ReefBeat).
