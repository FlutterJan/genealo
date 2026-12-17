# HANDOFF — `genealo` (`v4.0.0`)

- **Aktualny status:** Faza 11 (`T55`–`T60`) ukończona — wydanie **`v4.0.0`**:
  - **Rzeźbione w Blenderze 5.3 modele PBR `.glb` (`public/models/`):**
    - `sanctuary-island.glb` — lewitująca skalna wyspa z trawertynowym tarasem, mchem, mosiężnymi pierścieniami pokoleń, korzeniami pod spodem i świecącymi kamiennymi latarniami.
    - `ancient-trunk.glb` — organiczny, skręcony pień starego drzewa z korzeniami szkarpowymi.
    - `heirloom-monolith.glb` — fazowane monolity portretowe ze szczotkowaną złotą ramką (`Mat_BrassTrim`), cokołem (`Mat_Accent`) i rzeźbionym gniazdem gałęzi (`Mat_SocketBronze`).
    - `canopy-cluster.glb` i `union-rings.glb` — wielowarstwowe rozety liści ze złotymi pąkami oraz splecione złote obrączki.
  - **Swobodne sterowanie 3D po gałęziach (`DroneCameraRig.tsx`):** całkowite zastąpienie sztywnej szyny płynnym przesuwaniem (`Przesuwaj`: LPM przesuwa swobodnie po wszystkich gałęziach bez cofania kamery, PPM obraca 3D; `Obrót 3D`: LPM obraca 360° wokół wyspy) oraz **klikalnymi gałęziami 3D**, po których kamera przelatuje bezpośrednio między rodzicami i dziećmi.
- **Zdalne repozytorium GitHub:** `https://github.com/FlutterJan/genealo.git` (`main`, tag `v4.0.0`).
- **Zweryfikowane komendy:** `npm run lint` (0 błędów), `npm test` (`7 files, 21 passed`), `npm run build` (exit 0) oraz audyt `/browser` (wszystkie 5 modeli `.glb` HTTP 200, `0` błędów konsoli/WebGL).
- **Następny krok (opcjonalny po podłączeniu chmury):** konfiguracja `.env.local` dla produkcyjnego projektu Firebase i `firebase deploy --only firestore:rules,storage`.
