# Helping Hands

Ein gezeichnetes Jump and Run für 3 bis 6 Freunde, jeder am eigenen PC im Browser.

Einer schlafwandelt und sieht nur, was seine Kerze beleuchtet. Alle anderen sind riesige Hände, sehen alles und sind seine Trittsteine. Und jede Hand hat einen geheimen Auftrag.

**Spielen:** https://lucakuchler.github.io/helping-hands/

Einer erstellt einen Raum und schickt den Einladungslink an die anderen. Am besten redet ihr nebenbei, zum Beispiel über Discord.

## Technik

Eine statische Seite ohne Server und ohne Bauschritt: `index.html` im Browser öffnen genügt. Die Spieler verbinden sich direkt miteinander (PeerJS/WebRTC). Klappt das nicht, laufen die Spieldaten Ende-zu-Ende verschlüsselt (ECDH und AES-GCM) über öffentliche MQTT-Vermittler.

Mitgeliefert: [PeerJS](https://peerjs.com) (MIT), Schriften Ranchers und Nunito (SIL Open Font License 1.1).
