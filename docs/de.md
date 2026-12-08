# Red Sea ReefBeat

## Überblick

Diese Integration bringt deine **Red Sea ReefBeat** Aquariengeräte in Gladys, im lokalen Netzwerk: **ReefATO+** (Nachfüllanlage), **ReefDose 2 und 4** (Dosierpumpen), **ReefLED** (Lampen G1 und G2), **ReefMat** (Vliesfilter), **ReefRun** (Förderpumpe und Abschäumer) und **ReefWave** (Strömungspumpen).

Typische Anwendungen: eine Benachrichtigung, wenn der Lecksensor der Nachfüllanlage nass wird, wenn ihr Behälter leer ist oder ein Zusatz der Dosierpumpe zur Neige geht; einen Zusatz aus einer Szene dosieren; alle Geräte mit einer Szene in den Wartungsmodus setzen, während du im Becken arbeitest; den Verlauf von Behälter, Dosen und Rolle in Gladys behalten.

Alles bleibt in deinem Netzwerk: Gladys spricht direkt mit jedem Gerät, wie die ReefBeat-App zu Hause. Die Red-Sea-Cloud wird nicht genutzt, und es braucht kein Konto.

## Voraussetzungen

- Gladys Assistant 5.3.0 oder neuer.
- ReefBeat-Geräte, in der ReefBeat-App eingerichtet und mit demselben Netzwerk wie Gladys verbunden. Gib ihnen in deinem Router feste IP-Adressen.
- ReefControl und ReefPower werden noch nicht unterstützt: „Verbindung testen“ zeigt sie an.

## Konfiguration

1. Installiere die Integration und erlaube ihre **Netzwerkerkennung** (eine SSDP-Suche, die Gladys in deinem Netzwerk ausführt).
2. **IP-Adressen** (optional): leer lassen, wenn die Suche deine Geräte findet. Sonst gib ihre IP-Adressen durch Kommas getrennt ein, zum Beispiel `192.168.1.40, 192.168.1.41` (Geräte in einem anderen Subnetz, ein Netzwerk, das die Erkennung filtert).
3. **Befehle erlauben**: standardmäßig aus. Ein Aquarium hält Lebewesen am Leben: solange du das nicht einschaltest, liest Gladys deine Geräte nur. Dann lassen sich Wartung, Ein/Aus, automatisches Nachfüllen und Vorschub, manuelle Dosen und das LED-Programm über Geräte, Szenen und Widgets steuern.
4. **Leseintervall**: wie oft Gladys die Geräte liest, standardmäßig 30 Sekunden (15 bis 300).
5. Drücke **Verbindung testen**: sie sucht die Geräte, liest jedes und sagt, ob Befehle erlaubt sind.

## Verwendung

### Geräte

Öffne **Erkennung** und starte eine Suche: ein Gladys-Gerät pro ReefBeat-Gerät, benannt nach seinem Modell und dem Ende seiner Seriennummer (benenne es nach Belieben um). Jedes hat seinen **Modus** (automatisch, Wartung, aus, Fütterung, Notfall, Behälter leer, Rollenende…), einen Schalter **Wartung** und einen Schalter **In Betrieb** (aus hält das Gerät an).

| Gerät    | Gladys-Funktionen                                                                                                                                                              |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| ReefATO+ | Rest im Behälter (ml), verbleibende Behältertage, heute nachgefüllt (ml), Füllungen heute und gesamt, Wasserstand, Lecksensor, Temperatur, automatisches Nachfüllen (Schalter) |
| ReefDose | Pro Kopf: Rest des Zusatzes im Behälter (ml), Resttage, Tagesdosis (ml), heute dosiert (ml)                                                                                    |
| ReefLED  | Weiß- und Blaukanal (G1: 50, 90, 160) oder Intensität (G2: 60, 115, 170), Mondlicht (%), Lampentemperatur                                                                      |
| ReefMat  | Rest der Rolle (m), verbleibende Rollentage, Rollenstand, automatischer Vorschub (Schalter)                                                                                    |
| ReefRun  | Pro Pumpe: Leistung (%), Temperatur, Zustand                                                                                                                                   |
| ReefWave | Nur Modus, Wartung und Betrieb (ihr Wellenprogramm liegt in der Red-Sea-Cloud)                                                                                                 |

### Dashboard-Widgets

![Generierte Illustration der zwei Widgets: das Riffaquarium mit seinen Kacheln und dem Modus jedes Geräts, und die Köpfe der ReefDose mit der Taste für eine manuelle Dosis — kein Screenshot](https://raw.githubusercontent.com/William-De71/gladys-red-sea-reefbeat/main/docs/assets/widgets.de.png)

- **Riffaquarium**: Kacheln für das, was ausgeht (Nachfüllbehälter und seine Resttage, der Zusatz, der zuerst ausgeht, die ReefMat-Rolle und ihre Resttage), dann eine Zeile pro Gerät mit seinem Modus; ein Leck oder ein stummes Gerät in Rot.
- **ReefDose**: die Köpfe einer Dosierpumpe (die der Widget-Einstellung, die erste, wenn leer): Zusatz, ml pro Tag und heute, verbleibende ml, Resttage als Badge; wenn Befehle erlaubt sind, eine Taste **Manuelle Dosis**, die nach Kopf und Menge fragt.

### Szenen

Auslöser:

- **Modus geändert**: ein Gerät wechselt in Wartung, Fütterung oder Notfall, der Nachfüllbehälter ist leer, die ReefMat-Rolle endet, ein Gerät kehrt zu Automatisch zurück… (nicht für eine Änderung durch Gladys). Filter nach Gerät und neuem Modus.
- **Lecksensor**: der Lecksensor eines ReefATO+ wird nass oder wieder trocken.
- **Zusatz geht zur Neige**: ein Kopf hat nur noch so viele Tage wie die Vorratswarnung der Dosierpumpe (standardmäßig 2 Tage); einmal, bis der Behälter nachgefüllt ist.
- **Gerät verloren oder zurück**: ein Gerät antwortet mindestens 90 Sekunden nicht mehr oder antwortet wieder.

Aktionen (Befehle müssen erlaubt sein): **Manuelle Dosis** (Dosierpumpe, Kopf, 0,1 bis 500 ml), **ReefMat-Vlies vorschieben**, **ReefATO+ nach leerem Behälter neu starten**, **ReefLED zurück zum Programm**.

Ein Messwert ist ein Gerätewert: vergleiche ihn mit der üblichen Bedingung „Gerätewert“ (Behälter unter 2 000 ml, Rolle unter 3 m…).

Beispiele:

- Wenn der Lecksensor der Nachfüllanlage nass wird → eine Nachricht an dein Telefon senden und das Licht im Flur einschalten.
- Wenn ein Zusatz zur Neige geht → „{{triggerEvent.data.supplement}}“ zur Einkaufsliste hinzufügen.
- Jeden Sonntag um 10:00 → den Wartungsschalter aller Geräte ein- und eine Stunde später wieder ausschalten.

### Transport

Nur lokal: die Integration fragt jedes Gerät per einfachem HTTP in deinem Netzwerk ab (`/device-info`, `/dashboard`, `/mode`…), wie die ReefBeat-App im selben Netzwerk. Die Geräte werden über eine SSDP-Suche gefunden, die Gladys für die Integration ausführt. Keine Daten verlassen dein Netzwerk.

## Fehlerbehebung

- **Kein Gerät gefunden**: prüfe, ob Gladys und die Geräte im selben Netzwerk sind; gib ihre IP-Adressen in der Konfiguration ein; erlaube nach einer Neuinstallation die Netzwerkerkennung.
- **„antwortet nicht“**: öffne `http://<Adresse>/device-info` in einem Browser im selben Netzwerk; gib dem Gerät in deinem Router eine feste IP-Adresse. Ein Gerät mit geänderter Adresse findet die nächste Suche wieder.
- **„Befehle sind aus“**: aktiviere „Befehle erlauben“ in der Konfiguration.
- **Ein Wert ändert sich nicht**: manche Werte sendet das Gerät nur, wenn die Funktion eingeschaltet ist (Temperaturfühler der Nachfüllanlage, Lecksensor).
- Um ein Problem zu melden: die Versionen von Gladys und der Integration, das Ergebnis von „Verbindung testen“ und die Logs der Integration (Integrationen → Red Sea ReefBeat).
