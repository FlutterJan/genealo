# Architektura Systemu `genealo`

## 1. Stack i Tryby Działania
- **Frontend & PWA:** Next.js 15 (App Router), React 19, TypeScript strict, Tailwind CSS v4, Framer Motion.
- **Scena WebGL 3D & Kamera Drona:** Three.js + `@react-three/fiber` v9 + `@react-three/drei` v10 + czysty układ 3D (`src/lib/graph/layout3d.ts`).
- **Backend:** Firebase v11 (Auth: Google + E-mail, Cloud Firestore, Firebase Storage).
- **Tryb bezchmurowy / Offline:** Local Sandbox (`LocalSandboxRepository` z predefiniowanym 4-pokoleniowym rodem Kowalskich i Nowaków oraz przełącznikiem person) + Firebase Emulator Suite (`demo-genealo`) dla testów reguł bezpieczeństwa.

## 2. Schemat Kolekcji Firestore
Wszystkie dane drzewa mieszkają w subkolekcjach pod `trees/{treeId}`:
- `trees/{treeId}`: `{ name, ownerUid, planTier: 'free' | 'plus', createdAt, updatedAt }`
- `members/{uid}`: `{ uid, displayName, email, role: 'owner' | 'member', claimedPersonId?, joinedAt }`
- `invites/{inviteId}`: `{ code, treeId, targetPersonId, createdByUid, claimedByUid?, expiresAt }`
- `persons/{personId}` *(wyłącznie szkielet karty)*: `{ firstName, lastName, maidenName?, birthYear?, deathYear?, isLiving, gender?, avatarThumbUrl?, claimedByUid?, guardianUid, createdAt, updatedAt }`
- `unions/{unionId}`: `{ partnerIds: string[], type: 'marriage' | 'partnership' | 'divorced' | 'single_parent', startYear?, endYear? }`
- `unionChildren/{linkId}`: `{ unionId, childId, pedigree: 'biological' | 'adopted' | 'foster' | 'step' }`
- `entries/{entryId}`: `{ personId, category, label, content, eventDate?, visibility: 'tree' | 'close' | 'private', allowedUids: string[], authorUid, authorName, guardianUid, createdAt, updatedAt }`
- `media/{mediaId}`: `{ personId, type: 'photo' | 'video', storagePath, url, thumbUrl?, caption?, sizeBytes, durationSec?, visibility, allowedUids, authorUid, authorName, guardianUid, createdAt }`
- `proposals/{proposalId}`: `{ personId, targetType: 'person' | 'entry' | 'relation', targetId?, action, summary, before, after, proposerUid, proposerName, guardianUid, status: 'pending' | 'approved' | 'rejected', reviewedByUid?, createdAt, resolvedAt? }`

## 3. Macierz Prywatności i Uprawnień (RODO + Firestore Rules)
| Zasób | `tree` (Całe drzewo) | `close` (Najbliżsi) | `private` (Prywatne) | Edycja / Nadpisanie |
| :--- | :--- | :--- | :--- | :--- |
| `persons` | Wszyscy członkowie | — | — | Tylko `guardianUid` / `ownerUid`; inni składają `proposal` |
| `entries` | Wszyscy członkowie | `authorUid`, `guardianUid`, `uid in allowedUids` | Wyłącznie `authorUid`, `guardianUid` | Autor lub opiekun; inni składają `proposal` |
| `media` | Wszyscy członkowie | `authorUid`, `guardianUid`, `uid in allowedUids` | Wyłącznie `authorUid`, `guardianUid` | Publikacja natychmiastowa z jawnym autorem; usuwa autor/opiekun |

## 4. Flow Akceptacji Wersji (`proposals`)
1. Użytkownik będący opiekunem osoby (`guardianUid === uid` lub `ownerUid === uid`) zapisuje zmiany na `Person` / istniejącym `Entry` bezpośrednio.
2. Pozostali członkowie drzewa wysyłają dokument `proposals` ze stanem `before` → `after` (`status: 'pending'`).
3. Własne nowe wspomnienia (`memory`) i multimedia (`photo` / `video`) publikują się natychmiast z widocznym podpisem autora i wybraną prywatnością.
4. Opiekun przegląda diff w zakładce *Wersje* lub dzwonku propozycji i klika **Zatwierdź** (aplikuje zmianę i oznacza `approved`) albo **Odrzuć**.

## 5. Architektura Mediów (`free` vs `plus`)
- **Zdjęcia:** kompresja po stronie przeglądarki do WebP (`max 1920px` + miniatura `256px`).
- **Wideo:**
  - Plan `free`: do **45 s** i **25 MB** egzekwowane w kliencie oraz `storage.rules`.
  - Plan `plus`: do **180 s (3 min)** i **150 MB** egzekwowane w `storage.rules`, z warstwą `MediaProcessor` gotową pod transkodowanie Cloud Functions (FFmpeg).

## 6. Design System Warm Spatial 3D
- **Tło płótna:** ciepły kremowo-żółtawy (`#F7F3E6` / `#EFE9D6`).
- **Typografia:** wyłącznie ciepłe szarości (`#1F1E1B` AAA, `#57544C`, `#8A867B`).
- **Głębia 3D:** scena `perspective: 1400px`, karty ze sprężystym pochyleniem `±4°` i blikiem krawędziowym, przejście Z-axis (cofnięcie tła przy wysunięciu szuflady profilu).

## 7. Zapytania Chmurowe i Przenośność Danych (Fazy 6–8)
- **Zapytania Firestore `entries`/`media`:** 4 równoległe zapytania zgodne ze statyczną analizą reguł (`visibility == 'tree'`, `authorUid == uid`, `guardianUid == uid`, `visibility == 'close' && allowedUids array-contains uid`), plus reguła `collectionGroup` dla `members` i bezpośredni odczyt `invites/{code}`.
- **Przenośność między laptopami i programami:** archiwum `.genealo.json` (`genealo-archive-v1` w `src/lib/portability/json-archive.ts`), czysty eksporter/parser GEDCOM 5.5.1 (`src/lib/graph/gedcom.ts`) oraz widok druku/PDF (`PrintChronicleModal`).

